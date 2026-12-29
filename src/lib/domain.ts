import type {
  Advance,
  Assignment,
  BreakdownSeverity,
  BreakdownStatus,
  Database,
  Document,
  DocumentType,
  Driver,
  DriverStatus,
  Due,
  DueStatus,
  ExpenseCategory,
  ID,
  MaintenanceStatus,
  MaintenanceType,
  Payment,
  PaymentFrequency,
  PaymentMethod,
  RepairStatus,
  Vehicle,
  VehicleStatus,
} from '../types'
import { formatDate, formatMoney } from './format'
import { uid } from './ids'

export function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function localDayKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return typeof value === 'string' ? value.slice(0, 10) : ''
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function localMonthKey(value: string | Date): string {
  return localDayKey(value).slice(0, 7)
}

export function isToday(value: string): boolean {
  return localDayKey(value) === localDayKey(new Date())
}

export function isThisMonth(value: string): boolean {
  return localMonthKey(value) === localMonthKey(new Date())
}

export function isWithin(value: string, from: string, to: string): boolean {
  const key = localDayKey(value)
  return key >= from && key <= to
}

export function driverName(driver?: Driver | null): string {
  if (!driver) return 'Chauffeur inconnu'
  return [driver.lastName, driver.middleName, driver.firstName].filter(Boolean).join(' ')
}

export function shortDriverName(driver?: Driver | null): string {
  if (!driver) return '—'
  return `${driver.firstName} ${driver.lastName}`
}

export function vehicleLabel(vehicle?: Vehicle | null): string {
  if (!vehicle) return 'Véhicule inconnu'
  return `${vehicle.brand} ${vehicle.model} · ${vehicle.plate}`
}

export const driverStatusLabels: Record<DriverStatus, string> = {
  active: 'Actif',
  suspended: 'Suspendu',
  leave: 'En congé',
  inactive: 'Inactif',
}

export const vehicleStatusLabels: Record<VehicleStatus, string> = {
  available: 'Disponible',
  in_service: 'En service',
  maintenance: 'En maintenance',
  immobilized: 'Immobilisé',
  sold: 'Vendu',
}

export const frequencyLabels: Record<PaymentFrequency, string> = {
  daily: 'Journalier',
  weekly: 'Hebdomadaire',
  monthly: 'Mensuel',
  custom: 'Personnalisé',
}

export const dueStatusLabels: Record<DueStatus, string> = {
  pending: 'En attente',
  partial: 'Partiel',
  paid: 'Payé',
  overdue: 'En retard',
  waived: 'Annulé',
}

export const methodLabels: Record<PaymentMethod, string> = {
  cash: 'Espèces',
  mobile: 'Mobile Money',
  transfer: 'Virement bancaire',
  other: 'Autre',
}

export const expenseCategoryLabels: Record<ExpenseCategory, string> = {
  fuel: 'Carburant',
  repair: 'Réparation',
  maintenance: 'Entretien',
  parts: 'Achat de pièces',
  wash: 'Lavage',
  parking: 'Stationnement',
  admin: 'Frais administratifs',
  insurance: 'Assurance',
  taxes: 'Taxes et autorisations',
  salary: 'Salaire / rémunération',
  other: 'Autres dépenses',
}

export const severityLabels: Record<BreakdownSeverity, string> = {
  low: 'Faible',
  medium: 'Moyenne',
  high: 'Élevée',
  critical: 'Critique',
}

export const breakdownStatusLabels: Record<BreakdownStatus, string> = {
  open: 'Déclarée',
  diagnosed: 'Diagnostiquée',
  repairing: 'En réparation',
  repaired: 'Réparée',
  closed: 'Clôturée',
}

export const repairStatusLabels: Record<RepairStatus, string> = {
  planned: 'Planifiée',
  in_progress: 'En cours',
  done: 'Terminée',
}

export const maintenanceTypeLabels: Record<MaintenanceType, string> = {
  oil: 'Vidange',
  tires: 'Pneus',
  technical: 'Contrôle technique',
  service: 'Entretien général',
  other: 'Autre',
}

export const maintenanceStatusLabels: Record<MaintenanceStatus, string> = {
  planned: 'Planifié',
  done: 'Effectué',
  overdue: 'En retard',
}

export const documentTypeLabels: Record<DocumentType, string> = {
  license: 'Permis de conduire',
  registration: 'Carte rose',
  insurance: 'Assurance',
  technical: 'Contrôle technique',
  transport_auth: 'Autorisation de transport',
  contract: 'Contrat',
  receipt: 'Reçu',
  invoice: 'Facture',
  other: 'Autre document',
}

export function dueRemaining(due: Due): number {
  if (due.status === 'waived') return 0
  return Math.max(0, due.expectedAmount - due.paidAmount)
}

export function resolveDueStatus(due: Due, today = localDayKey(new Date())): DueStatus {
  if (due.status === 'waived') return 'waived'
  const remaining = dueRemaining(due)
  if (remaining <= 0) return 'paid'
  if (localDayKey(due.dueDate) < today) return 'overdue'
  if (due.paidAmount > 0) return 'partial'
  return 'pending'
}

export function getDriverAssignment(db: Database, driverId: ID): Assignment | undefined {
  return db.assignments.find(
    (assignment) => assignment.driverId === driverId && assignment.status === 'active',
  )
}

export function getVehicleAssignment(db: Database, vehicleId: ID): Assignment | undefined {
  return db.assignments.find(
    (assignment) => assignment.vehicleId === vehicleId && assignment.status === 'active',
  )
}

export function getDriver(db: Database, driverId: ID): Driver | undefined {
  return db.drivers.find((driver) => driver.id === driverId)
}

export function getVehicle(db: Database, vehicleId: ID): Vehicle | undefined {
  return db.vehicles.find((vehicle) => vehicle.id === vehicleId)
}

export function getDriverDues(db: Database, driverId: ID): Due[] {
  return db.dues
    .filter((due) => due.driverId === driverId)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
}

export function getDriverPayments(db: Database, driverId: ID): Payment[] {
  return db.payments
    .filter((payment) => payment.driverId === driverId)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function getDriverDebt(db: Database, driverId: ID, today = localDayKey(new Date())): number {
  return db.dues
    .filter(
      (due) =>
        due.driverId === driverId &&
        resolveDueStatus(due, today) !== 'waived' &&
        localDayKey(due.dueDate) <= today,
    )
    .reduce((total, due) => total + dueRemaining(due), 0)
}

export function getVehicleDebt(db: Database, vehicleId: ID, today = localDayKey(new Date())): number {
  return db.dues
    .filter(
      (due) =>
        due.vehicleId === vehicleId &&
        resolveDueStatus(due, today) !== 'waived' &&
        localDayKey(due.dueDate) <= today,
    )
    .reduce((total, due) => total + dueRemaining(due), 0)
}

export function getTotalDebt(db: Database, today = localDayKey(new Date())): number {
  return db.dues
    .filter((due) => resolveDueStatus(due, today) !== 'waived' && localDayKey(due.dueDate) <= today)
    .reduce((total, due) => total + dueRemaining(due), 0)
}

export function getDriverPaymentRate(db: Database, driverId: ID): number {
  const dues = db.dues.filter((due) => due.driverId === driverId && due.status !== 'waived')
  const expected = dues.reduce((total, due) => total + due.expectedAmount, 0)
  const paid = dues.reduce((total, due) => total + due.paidAmount, 0)
  if (!expected) return 0
  return Math.round((paid / expected) * 100)
}

export function getVehicleRevenue(db: Database, vehicleId: ID): number {
  return db.payments
    .filter((payment) => payment.vehicleId === vehicleId)
    .reduce((total, payment) => total + payment.amount, 0)
}

export function getVehicleExpenses(db: Database, vehicleId: ID): number {
  return db.expenses
    .filter((expense) => expense.vehicleId === vehicleId)
    .reduce((total, expense) => total + expense.amount, 0)
}

export function advanceBalance(advance: Advance): number {
  return Math.max(0, advance.amount - advance.repaidAmount)
}

export function getDriverAdvances(db: Database, driverId: ID): Advance[] {
  return db.advances
    .filter((advance) => advance.driverId === driverId)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function getDocumentStatus(document: Document, today = localDayKey(new Date())): 'expired' | 'soon' | 'valid' {
  if (!document.expiresAt) return 'valid'
  const key = localDayKey(document.expiresAt)
  if (key < today) return 'expired'
  const diff = Math.round(
    (new Date(key).getTime() - new Date(today).getTime()) / 86400000,
  )
  return diff <= 30 ? 'soon' : 'valid'
}

export function getMaintenanceStatus(
  task: { status: MaintenanceStatus; dueDate: string; dueMileage: number },
  vehicleMileage: number,
  today = localDayKey(new Date()),
): MaintenanceStatus {
  if (task.status === 'done') return 'done'
  if (task.dueDate && localDayKey(task.dueDate) < today) return 'overdue'
  if (task.dueMileage > 0 && vehicleMileage >= task.dueMileage) return 'overdue'
  return 'planned'
}

export function periodStepDays(frequency: PaymentFrequency, customDays: number): number {
  if (frequency === 'daily') return 1
  if (frequency === 'weekly') return 7
  if (frequency === 'monthly') return 30
  return Math.max(1, customDays || 1)
}

export function addPeriod(date: string, frequency: PaymentFrequency, customDays: number): string {
  const value = new Date(date)
  if (Number.isNaN(value.getTime())) return date
  if (frequency === 'monthly') {
    value.setMonth(value.getMonth() + 1)
  } else {
    value.setDate(value.getDate() + periodStepDays(frequency, customDays))
  }
  return localDayKey(value)
}

export interface DueDraft {
  periodStart: string
  periodEnd: string
  dueDate: string
  expectedAmount: number
}

export function buildDueSchedule(
  assignment: Assignment,
  from: string,
  to: string,
): DueDraft[] {
  const drafts: DueDraft[] = []
  let cursor = localDayKey(assignment.startDate)
  const limit = localDayKey(to)
  let guard = 0
  while (cursor <= limit && guard < 2000) {
    const next = addPeriod(cursor, assignment.frequency, assignment.customPeriodDays)
    const end = new Date(next)
    end.setDate(end.getDate() - 1)
    const periodEnd = localDayKey(end)
    if (periodEnd >= localDayKey(from)) {
      drafts.push({
        periodStart: cursor,
        periodEnd,
        dueDate: periodEnd,
        expectedAmount: assignment.expectedAmount,
      })
    }
    cursor = next
    guard += 1
  }
  return drafts
}

/**
 * Nombre de jours d'échéances générées à l'avance. 0 = jusqu'à la période en
 * cours : on ne crée pas d'échéances futures, qui apparaîtraient comme
 * « impayées » dans les listes et fausseraient les compteurs.
 */
export const DUE_HORIZON_DAYS = 0

export function addDaysKey(day: string, days: number): string {
  const date = new Date(`${localDayKey(day)}T00:00:00`)
  date.setDate(date.getDate() + days)
  return localDayKey(date)
}

/** Date limite de génération : aujourd'hui (+ horizon), sans dépasser la fin du contrat. */
export function dueHorizon(assignment: Assignment, today = localDayKey(new Date())): string {
  const horizon = addDaysKey(today, DUE_HORIZON_DAYS)
  const end = assignment.endDate ? localDayKey(assignment.endDate) : ''
  return end && end < horizon ? end : horizon
}

/** Nombre de jours de `from` à `to` (dates locales, `to` après `from` = positif). */
function daysBetween(from: string, to: string): number {
  const a = new Date(`${localDayKey(from)}T00:00:00`)
  const b = new Date(`${localDayKey(to)}T00:00:00`)
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

/** Libellé de note posé sur une échéance annulée par la règle du jour chauffeur. */
export const DRIVER_DAY_NOTE = 'Jour chauffeur'

/** Valeur par défaut de « 1 jour sur N » pour une nouvelle affectation. */
export const DEFAULT_DRIVER_DAY_EVERY = 6

/** La règle du jour chauffeur s'applique-t-elle à cette affectation ? */
export function hasDriverDays(assignment: Assignment): boolean {
  return assignment.frequency === 'daily' && (assignment.driverDayEvery ?? 0) >= 2
}

/**
 * Le jour `day` appartient-il au chauffeur ? Cycle compté depuis le début du
 * contrat : avec N = 6, les jours 6, 12, 18… (le début étant le jour 1).
 */
export function isDriverDay(assignment: Assignment, day: string): boolean {
  if (!hasDriverDays(assignment)) return false
  if (assignment.endDate && localDayKey(day) > localDayKey(assignment.endDate)) return false
  const index = daysBetween(assignment.startDate, day)
  if (index < 0) return false
  return (index + 1) % assignment.driverDayEvery === 0
}

/** Prochain jour chauffeur à partir de `from` (inclus), ou '' si la règle ne s'applique pas. */
export function nextDriverDay(assignment: Assignment, from = localDayKey(new Date())): string {
  if (!hasDriverDays(assignment)) return ''
  const start = localDayKey(assignment.startDate)
  let day = localDayKey(from) < start ? start : localDayKey(from)
  for (let i = 0; i < assignment.driverDayEvery; i += 1) {
    if (isDriverDay(assignment, day)) return day
    day = addDaysKey(day, 1)
  }
  return ''
}

/**
 * Met les échéances d'une affectation en accord avec la règle du jour chauffeur :
 * - une échéance impayée qui tombe un jour chauffeur est annulée (note « Jour chauffeur ») ;
 * - une échéance annulée par cette règle qui n'est plus un jour chauffeur (N changé
 *   ou règle retirée) est rétablie.
 * Les échéances qui ont reçu un versement ne sont jamais touchées.
 */
export function applyDriverDayRule(db: Database, assignment: Assignment): { waived: number; restored: number } {
  let waived = 0
  let restored = 0
  for (const due of db.dues) {
    if (due.assignmentId !== assignment.id || due.paidAmount > 0) continue
    const driverDay = isDriverDay(assignment, due.periodStart)
    const byRule = due.status === 'waived' && due.note.startsWith(DRIVER_DAY_NOTE)
    if (driverDay && due.status !== 'waived') {
      due.status = 'waived'
      due.note = `${DRIVER_DAY_NOTE} (1 jour sur ${assignment.driverDayEvery})`
      waived += 1
    } else if (!driverDay && byRule) {
      due.status = 'pending'
      due.note = ''
      restored += 1
    }
  }
  return { waived, restored }
}

/**
 * Montant applicable à une date : la dernière condition dont la date d'effet est
 * passée à cette date, sinon le montant actuel de l'affectation. Permet de
 * programmer un nouveau montant « à partir du » sans l'appliquer trop tôt.
 */
export function amountAt(assignment: Assignment, day: string): number {
  const key = localDayKey(day)
  let best: { from: string; amount: number } | null = null
  for (const change of assignment.conditionHistory ?? []) {
    const from = localDayKey(change.effectiveFrom)
    if (from <= key && (!best || from >= best.from)) best = { from, amount: change.amount }
  }
  return best?.amount ?? assignment.expectedAmount
}

/**
 * Ajoute dans `db` les échéances manquantes d'une affectation jusqu'à `until`.
 * La génération avance uniquement après la dernière échéance existante : elle ne
 * recrée jamais de périodes passées (par exemple après un changement de fréquence).
 */
export function appendMissingDues(db: Database, assignment: Assignment, until: string): Due[] {
  const own = db.dues.filter((due) => due.assignmentId === assignment.id)
  const existingDates = new Set(own.map((due) => localDayKey(due.dueDate)))
  const lastEnd = own.reduce(
    (max, due) => (localDayKey(due.periodEnd) > max ? localDayKey(due.periodEnd) : max),
    '',
  )
  const added: Due[] = []
  for (const item of buildDueSchedule(assignment, assignment.startDate, until)) {
    if (lastEnd && item.periodStart <= lastEnd) continue
    // Le jour du chauffeur n'a pas d'échéance : la recette lui revient.
    if (isDriverDay(assignment, item.periodStart)) continue
    if (existingDates.has(item.dueDate)) continue
    const due: Due = {
      id: uid('due'),
      assignmentId: assignment.id,
      driverId: assignment.driverId,
      vehicleId: assignment.vehicleId,
      periodStart: item.periodStart,
      periodEnd: item.periodEnd,
      dueDate: item.dueDate,
      expectedAmount: amountAt(assignment, item.periodStart),
      paidAmount: 0,
      status: 'pending',
      note: '',
    }
    db.dues.push(due)
    existingDates.add(item.dueDate)
    added.push(due)
  }
  return added
}

/** Échéances d'une affectation qui restent à payer, de la plus ancienne à la plus récente. */
export function getOpenDues(db: Database, assignmentId: ID): Due[] {
  return db.dues
    .filter((due) => due.assignmentId === assignmentId && dueRemaining(due) > 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

export interface DueAllocation {
  due: Due
  amount: number
}

/**
 * Répartit un montant sur les échéances ouvertes : d'abord `firstDueId` s'il est
 * donné, puis les autres de la plus ancienne à la plus récente.
 */
export function allocateAmount(
  openDues: Due[],
  amount: number,
  firstDueId?: ID,
): { allocations: DueAllocation[]; leftover: number } {
  const ordered = firstDueId
    ? [
        ...openDues.filter((due) => due.id === firstDueId),
        ...openDues.filter((due) => due.id !== firstDueId),
      ]
    : openDues
  const allocations: DueAllocation[] = []
  let left = amount
  for (const due of ordered) {
    if (left <= 0) break
    const applied = Math.min(left, dueRemaining(due))
    if (applied <= 0) continue
    allocations.push({ due, amount: applied })
    left -= applied
  }
  return { allocations, leftover: Math.max(0, left) }
}

/** Corrige l'ancien libellé de période enregistré avec une flèche mal encodée. */
/**
 * Libellé de période lisible : « 2026-12-26 → 2026-12-26 » devient « 26/12/2026 »,
 * « 2026-12-01 → 2026-12-07 » devient « 01/12/2026 → 07/12/2026 ». Répare aussi
 * l'ancienne flèche mal encodée (« â†’ »).
 */
export function formatPeriodLabel(label: string): string {
  const fixed = (label || '').replace(/â†’/g, '→')
  const range = fixed.match(/^\s*(\d{4}-\d{2}-\d{2})\s*→\s*(\d{4}-\d{2}-\d{2})\s*$/)
  const day = (iso: string) => iso.split('-').reverse().join('/')
  if (range) return range[1] === range[2] ? day(range[1]) : `${day(range[1])} → ${day(range[2])}`
  return fixed.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1')
}

/** Numéro de reçu commun à un versement réparti sur plusieurs échéances (RT-2026-0012/2 → RT-2026-0012). */
export function receiptBase(receiptNumber: string): string {
  return receiptNumber.split('/')[0]
}

export function getReceiptGroup(db: Database, payment: Payment): Payment[] {
  const base = receiptBase(payment.receiptNumber)
  return db.payments
    .filter((item) => receiptBase(item.receiptNumber) === base)
    .sort((a, b) => a.receiptNumber.localeCompare(b.receiptNumber, undefined, { numeric: true }))
}

/** Versements reçus un jour donné pour une affectation. */
export function getDayPayments(db: Database, assignmentId: ID, day: string): Payment[] {
  return db.payments.filter(
    (payment) => payment.assignmentId === assignmentId && localDayKey(payment.date) === day,
  )
}

/** Clôture de caisse d'un jour, s'il y en a une : sa présence marque la journée comme validée. */
export function getDayCashSession(db: Database, day: string) {
  return db.cashSessions.find((session) => localDayKey(session.date) === day)
}

/** Fond de caisse proposé : montant compté à la dernière clôture avant ce jour. */
export function getOpeningCash(db: Database, day: string): number {
  const existing = getDayCashSession(db, day)
  if (existing) return existing.openingAmount
  const previous = db.cashSessions
    .filter((session) => localDayKey(session.date) < day)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  return previous?.realAmount ?? 0
}

/**
 * Entrées et sorties en espèces d'un jour (versements, remboursements d'avance,
 * dépenses, mouvements manuels). Les versements des affectations de
 * `excludeAssignments` sont ignorés, pour les remplacer par ceux de la feuille du jour.
 */
export function getDayCashFlow(
  db: Database,
  day: string,
  excludeAssignments?: Set<ID>,
): { cashIn: number; cashOut: number } {
  const sameDay = (value: string) => localDayKey(value) === day
  let cashIn = 0
  let cashOut = 0
  for (const payment of db.payments) {
    if (payment.method !== 'cash' || !sameDay(payment.date)) continue
    if (excludeAssignments?.has(payment.assignmentId)) continue
    cashIn += payment.amount
  }
  for (const repayment of db.advanceRepayments) {
    if (repayment.method === 'cash' && sameDay(repayment.date)) cashIn += repayment.amount
  }
  for (const expense of db.expenses) {
    if (expense.method === 'cash' && sameDay(expense.date)) cashOut += expense.amount
  }
  for (const entry of db.treasuryEntries) {
    if (entry.method !== 'cash' || !sameDay(entry.date)) continue
    if (entry.type === 'in') cashIn += entry.amount
    else cashOut += entry.amount
  }
  return { cashIn, cashOut }
}

export interface TreasuryItem {
  id: string
  date: string
  type: 'in' | 'out'
  category: string
  amount: number
  method: PaymentMethod
  reference: string
  description: string
  source: 'payment' | 'advance' | 'expense' | 'manual'
}

export function getTreasuryEntries(db: Database): TreasuryItem[] {
  const items: TreasuryItem[] = []

  for (const payment of db.payments) {
    const driver = getDriver(db, payment.driverId)
    items.push({
      id: `pay-${payment.id}`,
      date: payment.date,
      type: 'in',
      category: 'Versement chauffeur',
      amount: payment.amount,
      method: payment.method,
      reference: payment.receiptNumber,
      description: `${driverName(driver)} · ${formatPeriodLabel(payment.periodLabel)}`,
      source: 'payment',
    })
  }

  for (const repayment of db.advanceRepayments) {
    const driver = getDriver(db, repayment.driverId)
    items.push({
      id: `adv-${repayment.id}`,
      date: repayment.date,
      type: 'in',
      category: 'Remboursement avance',
      amount: repayment.amount,
      method: repayment.method,
      reference: repayment.advanceId,
      description: `Remboursement avance · ${driverName(driver)}`,
      source: 'advance',
    })
  }

  for (const expense of db.expenses) {
    items.push({
      id: `exp-${expense.id}`,
      date: expense.date,
      type: 'out',
      category: expenseCategoryLabels[expense.category],
      amount: expense.amount,
      method: expense.method,
      reference: expense.reference,
      description: expense.description,
      source: 'expense',
    })
  }

  for (const entry of db.treasuryEntries) {
    items.push({
      id: `tre-${entry.id}`,
      date: entry.date,
      type: entry.type,
      category: entry.category,
      amount: entry.amount,
      method: entry.method,
      reference: entry.reference,
      description: entry.description,
      source: 'manual',
    })
  }

  return items.sort((a, b) => b.date.localeCompare(a.date))
}

export function getTreasuryBalance(db: Database): number {
  return getTreasuryEntries(db).reduce(
    (total, entry) => total + (entry.type === 'in' ? entry.amount : -entry.amount),
    0,
  )
}

export function getPeriodTreasury(db: Database, from: string, to: string): TreasuryItem[] {
  return getTreasuryEntries(db).filter((entry) => isWithin(entry.date, from, to))
}

export interface DashboardStats {
  vehiclesTotal: number
  vehiclesInService: number
  vehiclesAvailable: number
  vehiclesMaintenance: number
  driversActive: number
  activeAssignments: number
  expectedToday: number
  receivedToday: number
  remainingToday: number
  totalDebt: number
  overdueDrivers: number
  revenueMonth: number
  expensesMonth: number
  balanceMonth: number
  collectionRate: number
  openBreakdowns: number
  expiringDocuments: number
}

export function getDashboardStats(db: Database): DashboardStats {
  const today = localDayKey(new Date())
  const month = localMonthKey(new Date())

  const expectedToday = db.dues
    .filter((due) => localDayKey(due.dueDate) === today && due.status !== 'waived')
    .reduce((total, due) => total + due.expectedAmount, 0)
  const receivedToday = db.payments
    .filter((payment) => localDayKey(payment.date) === today)
    .reduce((total, payment) => total + payment.amount, 0)
  const remainingToday = db.dues
    .filter((due) => localDayKey(due.dueDate) === today)
    .reduce((total, due) => total + dueRemaining(due), 0)

  const monthDues = db.dues.filter(
    (due) => localMonthKey(due.dueDate) === month && due.status !== 'waived',
  )
  const monthExpected = monthDues.reduce((total, due) => total + due.expectedAmount, 0)
  const monthPaid = monthDues.reduce((total, due) => total + due.paidAmount, 0)

  const overdueDrivers = new Set(
    db.dues
      .filter((due) => resolveDueStatus(due, today) === 'overdue')
      .map((due) => due.driverId),
  ).size

  return {
    vehiclesTotal: db.vehicles.filter((vehicle) => vehicle.status !== 'sold').length,
    vehiclesInService: db.vehicles.filter((vehicle) => vehicle.status === 'in_service').length,
    vehiclesAvailable: db.vehicles.filter((vehicle) => vehicle.status === 'available').length,
    vehiclesMaintenance: db.vehicles.filter((vehicle) => vehicle.status === 'maintenance').length,
    driversActive: db.drivers.filter((driver) => driver.status === 'active').length,
    activeAssignments: db.assignments.filter((assignment) => assignment.status === 'active').length,
    expectedToday,
    receivedToday,
    remainingToday,
    totalDebt: getTotalDebt(db),
    overdueDrivers,
    revenueMonth: db.payments
      .filter((payment) => localMonthKey(payment.date) === month)
      .reduce((total, payment) => total + payment.amount, 0),
    expensesMonth: db.expenses
      .filter((expense) => localMonthKey(expense.date) === month)
      .reduce((total, expense) => total + expense.amount, 0),
    balanceMonth:
      db.payments
        .filter((payment) => localMonthKey(payment.date) === month)
        .reduce((total, payment) => total + payment.amount, 0) -
      db.expenses
        .filter((expense) => localMonthKey(expense.date) === month)
        .reduce((total, expense) => total + expense.amount, 0),
    collectionRate: monthExpected ? Math.round((monthPaid / monthExpected) * 100) : 0,
    openBreakdowns: db.breakdowns.filter(
      (breakdown) => !['repaired', 'closed'].includes(breakdown.status),
    ).length,
    expiringDocuments: db.documents.filter(
      (document) => getDocumentStatus(document, today) !== 'valid',
    ).length,
  }
}

export interface DailyPoint {
  key: string
  label: string
  total: number
}

export function getPaymentsByDay(db: Database, days = 7): DailyPoint[] {
  const result: DailyPoint[] = []
  const now = new Date()
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(now)
    date.setDate(now.getDate() - index)
    const key = localDayKey(date)
    const total = db.payments
      .filter((payment) => localDayKey(payment.date) === key)
      .reduce((sum, payment) => sum + payment.amount, 0)
    result.push({
      key,
      label: new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date).replace('.', ''),
      total,
    })
  }
  return result
}

export function getExpensesByDay(db: Database, days = 7): DailyPoint[] {
  const result: DailyPoint[] = []
  const now = new Date()
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(now)
    date.setDate(now.getDate() - index)
    const key = localDayKey(date)
    const total = db.expenses
      .filter((expense) => localDayKey(expense.date) === key)
      .reduce((sum, expense) => sum + expense.amount, 0)
    result.push({
      key,
      label: new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date).replace('.', ''),
      total,
    })
  }
  return result
}

export interface TopDriver {
  driver: Driver
  paid: number
  rate: number
}

export function getTopDrivers(db: Database, limit = 5): TopDriver[] {
  return db.drivers
    .map((driver) => ({
      driver,
      paid: getDriverPayments(db, driver.id).reduce((total, payment) => total + payment.amount, 0),
      rate: getDriverPaymentRate(db, driver.id),
    }))
    .filter((item) => item.paid > 0)
    .sort((a, b) => b.paid - a.paid)
    .slice(0, limit)
}

export interface TopVehicle {
  vehicle: Vehicle
  revenue: number
  expenses: number
}

export function getTopVehicles(db: Database, limit = 5): TopVehicle[] {
  return db.vehicles
    .map((vehicle) => ({
      vehicle,
      revenue: getVehicleRevenue(db, vehicle.id),
      expenses: getVehicleExpenses(db, vehicle.id),
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit)
}

export interface Alert {
  id: string
  tone: 'danger' | 'warning' | 'info'
  title: string
  message: string
  date: string
  link: string
  category: 'payment' | 'document' | 'breakdown' | 'maintenance' | 'contract'
}

export function getNotifications(db: Database, scopeDriverId?: ID): Alert[] {
  const today = localDayKey(new Date())
  const alerts: Alert[] = []
  const scoped = scopeDriverId !== undefined
  const scopedVehicleId = scopeDriverId
    ? getDriverAssignment(db, scopeDriverId)?.vehicleId
    : undefined
  const link = (path: string) => (scoped ? '/app/mon-espace' : path)

  const overdueByDriver = new Map<ID, Due[]>()
  for (const due of db.dues) {
    if (resolveDueStatus(due, today) !== 'overdue') continue
    if (scopeDriverId && due.driverId !== scopeDriverId) continue
    const list = overdueByDriver.get(due.driverId) ?? []
    list.push(due)
    overdueByDriver.set(due.driverId, list)
  }
  for (const [driverId, driverDues] of overdueByDriver) {
    const driver = getDriver(db, driverId)
    const total = driverDues.reduce((sum, due) => sum + dueRemaining(due), 0)
    alerts.push({
      id: `due-${driverId}`,
      tone: 'danger',
      title: 'Retard de versement',
      message: `${driverName(driver)} a ${driverDues.length} échéance(s) en retard pour ${formatMoney(total, db.company.currency)}.`,
      date: driverDues.reduce(
        (min, due) => (due.dueDate < min ? due.dueDate : min),
        driverDues[0].dueDate,
      ),
      link: link('/app/dettes'),
      category: 'payment',
    })
  }

  for (const document of db.documents) {
    const status = getDocumentStatus(document, today)
    if (status === 'valid') continue
    if (
      scopeDriverId &&
      document.driverId !== scopeDriverId &&
      document.vehicleId !== scopedVehicleId
    ) {
      continue
    }
    const owner = document.vehicleId
      ? vehicleLabel(getVehicle(db, document.vehicleId))
      : driverName(getDriver(db, document.driverId))
    alerts.push({
      id: `doc-${document.id}`,
      tone: status === 'expired' ? 'danger' : 'warning',
      title: status === 'expired' ? 'Document expiré' : 'Document bientôt expiré',
      message: `${document.title} (${owner})${document.expiresAt ? ` — ${status === 'expired' ? 'expiré depuis le' : 'expire le'} ${formatDate(document.expiresAt)}` : ''}`,
      date: document.expiresAt,
      link: link('/app/documents'),
      category: 'document',
    })
  }

  for (const breakdown of db.breakdowns) {
    if (['repaired', 'closed'].includes(breakdown.status)) continue
    if (
      scopeDriverId &&
      breakdown.driverId !== scopeDriverId &&
      breakdown.vehicleId !== scopedVehicleId
    ) {
      continue
    }
    alerts.push({
      id: `brk-${breakdown.id}`,
      tone: breakdown.severity === 'critical' ? 'danger' : 'warning',
      title: 'Véhicule en panne',
      message: `${vehicleLabel(getVehicle(db, breakdown.vehicleId))} — ${breakdown.description}`,
      date: breakdown.reportedAt,
      link: link('/app/maintenance'),
      category: 'breakdown',
    })
  }

  for (const task of db.maintenance) {
    if (scopeDriverId && task.vehicleId !== scopedVehicleId) continue
    const vehicle = getVehicle(db, task.vehicleId)
    const status = getMaintenanceStatus(task, vehicle?.mileage ?? 0, today)
    if (status !== 'overdue') continue
    alerts.push({
      id: `mnt-${task.id}`,
      tone: 'warning',
      title: 'Entretien à effectuer',
      message: `${task.title} — ${vehicleLabel(vehicle)}`,
      date: task.dueDate || today,
      link: link('/app/kilometrage'),
      category: 'maintenance',
    })
  }

  for (const assignment of db.assignments) {
    if (assignment.status !== 'active' || !assignment.endDate) continue
    if (scopeDriverId && assignment.driverId !== scopeDriverId) continue
    const diff = Math.round(
      (new Date(assignment.endDate).getTime() - new Date(today).getTime()) / 86400000,
    )
    if (diff < 0 || diff > 14) continue
    alerts.push({
      id: `aff-${assignment.id}`,
      tone: 'info',
      title: "Contrat d'affectation à échéance",
      message: `${assignment.number} — ${driverName(getDriver(db, assignment.driverId))} se termine le ${assignment.endDate}.`,
      date: assignment.endDate,
      link: link('/app/affectations'),
      category: 'contract',
    })
  }

  return alerts.sort((a, b) => b.date.localeCompare(a.date))
}
