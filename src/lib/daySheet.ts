import type { Assignment, CashSession, Database, Driver, ID, Payment, PaymentMethod, Vehicle } from '../types'
import {
  allocateAmount,
  driverName,
  dueRemaining,
  getDayCashFlow,
  getDayCashSession,
  getDayPayments,
  getDriver,
  getOpenDues,
  getVehicle,
  localDayKey,
  receiptBase,
  isDriverDay,
} from './domain'
import { nextReceiptNumber, uid } from './ids'

export interface DayLineInput {
  assignmentId: ID
  /** 0 = rien versé ce jour (annule les versements déjà saisis pour ce jour). */
  amount: number
  method: PaymentMethod
}

export interface ValidateDayInput {
  date: string
  lines: DayLineInput[]
  cash: {
    openingAmount: number
    /** Montant compté ; vide = égal au montant théorique. */
    realAmount?: number
    note: string
  }
}

export interface ValidateDayResult {
  recorded: number
  corrected: number
  total: number
}

export interface ApplyPaymentInput {
  assignment: Assignment
  amount: number
  method: PaymentMethod
  date: string
  actorId: ID
  reference: string
  note: string
  /** Échéance à solder en premier ; ensuite les plus anciennes. */
  firstDueId?: ID
  /** Numéro de reçu à réutiliser (correction d'une journée). */
  receiptNumber?: string
}

/**
 * Répartit un montant sur les échéances ouvertes d'une affectation et crée une
 * ligne de versement par échéance touchée (reçu commun PREFIX-AAAA-NNNN, /2, /3...).
 */
export function applyPayment(draft: Database, input: ApplyPaymentInput): Payment[] {
  const { assignment } = input
  const driver = driverName(getDriver(draft, assignment.driverId))
  const openDues = getOpenDues(draft, assignment.id)
  if (openDues.length === 0) throw new Error(`${driver} : aucune échéance à régler.`)
  const { allocations, leftover } = allocateAmount(openDues, input.amount, input.firstDueId)
  if (leftover > 0) {
    const totalOpen = openDues.reduce((total, due) => total + dueRemaining(due), 0)
    throw new Error(
      `${driver} : le montant dépasse le total restant dû (${totalOpen} ${draft.company.currency}).`,
    )
  }

  const base =
    input.receiptNumber ?? nextReceiptNumber(draft.payments, draft.company.receiptPrefix)
  const created = allocations.map(({ due, amount }, index) => {
    const remaining = dueRemaining(due)
    const payment: Payment = {
      id: uid('pay'),
      receiptNumber: index === 0 ? base : `${base}/${index + 1}`,
      assignmentId: assignment.id,
      dueId: due.id,
      driverId: due.driverId,
      vehicleId: due.vehicleId,
      date: input.date,
      periodLabel: `${due.periodStart} → ${due.periodEnd}`,
      expectedAmount: due.expectedAmount,
      amount,
      remainingAfter: Math.max(0, remaining - amount),
      method: input.method,
      receivedBy: input.actorId,
      reference: input.reference,
      note: input.note,
    }
    due.paidAmount += amount
    due.status = due.paidAmount >= due.expectedAmount ? 'paid' : 'partial'
    return payment
  })
  draft.payments.unshift(...[...created].reverse())
  return created
}

/** Retire des versements et rend leurs montants aux échéances concernées. */
export function revertPayments(draft: Database, payments: Payment[]): void {
  const ids = new Set(payments.map((payment) => payment.id))
  for (const payment of payments) {
    const due = draft.dues.find((item) => item.id === payment.dueId)
    if (!due) continue
    due.paidAmount = Math.max(0, due.paidAmount - payment.amount)
    if (due.status !== 'waived') {
      due.status =
        due.paidAmount >= due.expectedAmount ? 'paid' : due.paidAmount > 0 ? 'partial' : 'pending'
    }
  }
  draft.payments = draft.payments.filter((payment) => !ids.has(payment.id))
}

function audit(
  userId: ID,
  action: string,
  entity: string,
  entityId: string,
  oldValue: string,
  newValue: string,
  reason: string,
) {
  return { id: uid('aud'), date: new Date().toISOString(), userId, action, entity, entityId, oldValue, newValue, reason }
}

/**
 * Applique la feuille des versements d'une journée : chaque ligne modifiée remplace
 * les versements déjà saisis ce jour pour l'affectation (en gardant le numéro de
 * reçu), puis la caisse du jour est clôturée ou mise à jour.
 */
export function applyDaySheet(draft: Database, input: ValidateDayInput, actorId: ID): ValidateDayResult {
  const day = localDayKey(input.date)
  const result: ValidateDayResult = { recorded: 0, corrected: 0, total: 0 }
  const wasValidated = Boolean(getDayCashSession(draft, day))
  for (const line of input.lines) {
    const assignment = draft.assignments.find((item) => item.id === line.assignmentId)
    if (!assignment) continue
    const previous = getDayPayments(draft, assignment.id, day)
    const previousTotal = previous.reduce((sum, item) => sum + item.amount, 0)
    const unchanged =
      previousTotal === line.amount &&
      (line.amount === 0 || previous.every((item) => item.method === line.method))
    if (unchanged) {
      result.total += line.amount
      continue
    }

    const driver = driverName(getDriver(draft, assignment.driverId))
    const receiptNumber = previous.length ? receiptBase(previous[0].receiptNumber) : undefined
    if (previous.length) revertPayments(draft, previous)
    if (line.amount > 0) {
      const dayDue = getOpenDues(draft, assignment.id).find(
        (due) => localDayKey(due.dueDate) === day,
      )
      applyPayment(draft, {
        assignment,
        amount: line.amount,
        method: line.method,
        date: day,
        actorId: actorId,
        reference: '',
        note: `Versements du jour ${day}`,
        firstDueId: dayDue?.id,
        receiptNumber,
      })
    }
    result.total += line.amount
    if (previous.length) {
      result.corrected += 1
      draft.audit.unshift(
        audit(
          actorId,
          'Correction versement du jour',
          'Versement',
          assignment.id,
          `${previousTotal} ${draft.company.currency}`,
          `${line.amount} ${draft.company.currency}`,
          `${driver} — journée du ${day}`,
        ),
      )
    } else {
      result.recorded += 1
    }
  }

  // Clôture de caisse de la journée (une seule par jour, mise à jour si on corrige).
  const { cashIn, cashOut } = getDayCashFlow(draft, day)
  const theoretical = input.cash.openingAmount + cashIn - cashOut
  const real = input.cash.realAmount ?? theoretical
  const existing = getDayCashSession(draft, day)
  const session: CashSession = {
    id: existing?.id ?? uid('cash'),
    date: day,
    openingAmount: input.cash.openingAmount,
    closingAmount: real,
    theoreticalAmount: theoretical,
    realAmount: real,
    difference: real - theoretical,
    note: input.cash.note,
    status: 'closed',
    userId: actorId,
  }
  if (existing) Object.assign(existing, session)
  else draft.cashSessions.unshift(session)

  draft.audit.unshift(
    audit(
      actorId,
      wasValidated ? 'Correction journée' : 'Validation journée',
      'Caisse',
      session.id,
      '',
      `${result.total} ${draft.company.currency} encaissé — caisse ${real} ${draft.company.currency}`,
      `Journée du ${day} : ${result.recorded} versement(s), ${result.corrected} correction(s)`,
    ),
  )
  return result
}

export interface SheetRow {
  assignment: Assignment
  driver?: Driver
  vehicle?: Vehicle
  /** Montant attendu pour ce jour (échéances dont la date est ce jour). */
  expected: number
  /** Reste dû sur les échéances antérieures à ce jour. */
  arrears: number
  /** Versements déjà enregistrés ce jour. */
  saved: Payment[]
  savedTotal: number
  /** Jour du chauffeur : rien n'est attendu, la recette lui appartient. */
  driverDay: boolean
}

/** Lignes de la feuille du jour : partagé entre la version web et l'application mobile. */
export function buildDaySheetRows(db: Database, day: string, showAll = false): SheetRow[] {
  return db.assignments
    .map((assignment): SheetRow | null => {
      let expected = 0
      let arrears = 0
      let hasDueToday = false
      for (const due of db.dues) {
        if (due.assignmentId !== assignment.id || due.status === 'waived') continue
        const key = localDayKey(due.dueDate)
        if (key === day) {
          expected += due.expectedAmount
          hasDueToday = true
        } else if (key < day) {
          arrears += dueRemaining(due)
        }
      }
      const saved = getDayPayments(db, assignment.id, day)
      const savedTotal = saved.reduce((total, payment) => total + payment.amount, 0)
      // Les versements du jour sont déjà comptés dans les échéances : on les rend
      // aux retards pour afficher la situation telle qu'elle était avant ce jour.
      for (const payment of saved) {
        const due = db.dues.find((item) => item.id === payment.dueId)
        if (due && localDayKey(due.dueDate) < day) arrears += payment.amount
      }
      const driverDay = assignment.status === 'active' && isDriverDay(assignment, day) && !hasDueToday
      const include =
        hasDueToday || driverDay || saved.length > 0 || (showAll && assignment.status === 'active')
      return include
        ? {
            assignment,
            driver: getDriver(db, assignment.driverId),
            vehicle: getVehicle(db, assignment.vehicleId),
            expected,
            arrears,
            saved,
            savedTotal,
            driverDay,
          }
        : null
    })
    .filter((row): row is SheetRow => row !== null)
    .sort((a, b) => driverName(a.driver).localeCompare(driverName(b.driver)))
}
