import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  clearPersistedDatabase,
  cloneSeed,
  isDatabase,
  loadDatabase,
  persistDatabase,
} from '../lib/db'
import { nextAdvanceReference, nextReceiptNumber, uid } from '../lib/ids'
import { can } from '../lib/permissions'
import type { ActionKey } from '../lib/permissions'
import {
  advanceBalance,
  buildDueSchedule,
  driverName,
  getDriver,
  getVehicle,
  localDayKey,
  vehicleLabel,
} from '../lib/domain'
import type {
  Advance,
  AdvanceRepayment,
  AuditEntry,
  Breakdown,
  BreakdownSeverity,
  CashSession,
  Database,
  Document,
  Due,
  Expense,
  ExpenseCategory,
  ID,
  MaintenanceTask,
  MaintenanceType,
  MileageLog,
  Payment,
  PaymentMethod,
  Repair,
  RepairStatus,
  TreasuryEntry,
  TreasuryType,
  User,
} from '../types'

export interface NewPaymentInput {
  assignmentId: ID
  dueId: ID
  amount: number
  method: PaymentMethod
  reference: string
  note: string
  date: string
}

export interface NewExpenseInput {
  date: string
  category: ExpenseCategory
  amount: number
  vehicleId: ID
  driverId: ID
  description: string
  paidBy: string
  method: PaymentMethod
  receiptUrl: string
  notes: string
}

export interface NewAdvanceInput {
  driverId: ID
  date: string
  amount: number
  reason: string
  repaymentMode: string
  installments: number
  note: string
}

export interface NewRepaymentInput {
  advanceId: ID
  date: string
  amount: number
  method: PaymentMethod
  note: string
}

export interface NewBreakdownInput {
  vehicleId: ID
  driverId: ID
  reportedAt: string
  description: string
  severity: BreakdownSeverity
  photo: string
  mileage: number
}

export interface NewRepairInput {
  breakdownId: ID
  vehicleId: ID
  garage: string
  diagnosis: string
  estimatedCost: number
  actualCost: number
  startDate: string
  endDate: string
  parts: string
  notes: string
  status: RepairStatus
}

export interface NewMileageInput {
  vehicleId: ID
  driverId: ID
  date: string
  mileage: number
  note: string
}

export interface NewMaintenanceInput {
  vehicleId: ID
  type: MaintenanceType
  title: string
  dueMileage: number
  dueDate: string
  notes: string
}

export interface NewDocumentInput {
  type: Document['type']
  title: string
  reference: string
  driverId: ID
  vehicleId: ID
  issuedAt: string
  expiresAt: string
  fileUrl: string
  notes: string
}

export interface NewTreasuryInput {
  date: string
  type: TreasuryType
  category: string
  amount: number
  method: PaymentMethod
  reference: string
  description: string
}

export interface CashSessionInput {
  date: string
  openingAmount: number
  realAmount: number
  theoreticalAmount: number
  note: string
}

interface DataContextValue {
  db: Database
  currentUser: User | null
  currentUserId: ID | null
  login: (email: string, password: string, remember?: boolean) => User
  logout: () => void
  changePassword: (currentPassword: string, newPassword: string) => void
  updateDb: (updater: (draft: Database) => void) => void
  resetDb: () => void
  importDb: (data: Database) => void
  recordAudit: (
    action: string,
    entity: string,
    entityId: string,
    oldValue: string,
    newValue: string,
    reason: string,
  ) => void
  recordPayment: (input: NewPaymentInput) => Payment
  generateDues: (assignmentId: ID, untilDate: string) => number
  waiveDue: (dueId: ID, reason: string) => void
  endAssignment: (assignmentId: ID, endDate: string, reason: string) => void
  addExpense: (input: NewExpenseInput) => void
  createAdvance: (input: NewAdvanceInput) => void
  repayAdvance: (input: NewRepaymentInput) => void
  reportBreakdown: (input: NewBreakdownInput) => void
  addRepair: (input: NewRepairInput) => void
  addMileage: (input: NewMileageInput) => void
  addMaintenanceTask: (input: NewMaintenanceInput) => void
  completeMaintenance: (taskId: ID) => void
  addDocument: (input: NewDocumentInput) => void
  addTreasuryEntry: (input: NewTreasuryInput) => void
  saveCashSession: (input: CashSessionInput) => void
}

const DataContext = createContext<DataContextValue | null>(null)

function cloneDatabase(database: Database): Database {
  return JSON.parse(JSON.stringify(database)) as Database
}

function makeAudit(
  userId: ID,
  action: string,
  entity: string,
  entityId: string,
  oldValue: string,
  newValue: string,
  reason: string,
): AuditEntry {
  return {
    id: uid('aud'),
    date: new Date().toISOString(),
    userId,
    action,
    entity,
    entityId,
    oldValue,
    newValue,
    reason,
  }
}

const SESSION_KEY = 'roottaxi-session'

function readStoredSession(): ID | null {
  if (typeof window === 'undefined') return null
  return window.sessionStorage.getItem(SESSION_KEY) || window.localStorage.getItem(SESSION_KEY)
}

function storeSession(userId: ID, remember: boolean) {
  window.sessionStorage.removeItem(SESSION_KEY)
  window.localStorage.removeItem(SESSION_KEY)
  if (remember) window.localStorage.setItem(SESSION_KEY, userId)
  else window.sessionStorage.setItem(SESSION_KEY, userId)
}

function clearSession() {
  window.sessionStorage.removeItem(SESSION_KEY)
  window.localStorage.removeItem(SESSION_KEY)
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database>(() => loadDatabase())
  const [currentUserId, setCurrentUserIdState] = useState<ID | null>(readStoredSession)

  useEffect(() => {
    persistDatabase(db)
  }, [db])

  const currentUser = useMemo(
    () => db.users.find((user) => user.id === currentUserId && user.status === 'active') ?? null,
    [db.users, currentUserId],
  )

  const login = useCallback(
    (email: string, password: string, remember = true) => {
      const normalizedEmail = email.trim().toLowerCase()
      const user = db.users.find((item) => item.email.trim().toLowerCase() === normalizedEmail)
      if (!user || user.password !== password) {
        throw new Error('Email ou mot de passe incorrect.')
      }
      if (user.status !== 'active') {
        throw new Error('Ce compte est dÃ©sactivÃ©. Contactez un administrateur.')
      }
      setCurrentUserIdState(user.id)
      storeSession(user.id, remember)
      return user
    },
    [db.users],
  )

  const logout = useCallback(() => {
    clearSession()
    setCurrentUserIdState(null)
  }, [])

  const requireActor = useCallback((): User => {
    if (!currentUser) {
      throw new Error('Votre session a expirÃ©. Veuillez vous reconnecter.')
    }
    return currentUser
  }, [currentUser])

  const requireAction = useCallback(
    (action: ActionKey): User => {
      const actor = requireActor()
      if (!can(actor.role, action)) {
        throw new Error(
          `Votre rÃ´le (${actor.role}) ne vous autorise pas Ã  effectuer cette action.`,
        )
      }
      return actor
    },
    [requireActor],
  )

  const updateDb = useCallback((updater: (draft: Database) => void) => {
    setDb((previous) => {
      const draft = cloneDatabase(previous)
      updater(draft)
      return draft
    })
  }, [])

  const resetDb = useCallback(() => {
    requireAction('data.reset')
    clearPersistedDatabase()
    setDb(cloneSeed())
  }, [requireAction])

  const importDb = useCallback(
    (data: Database) => {
      requireAction('settings.manage')
      if (!isDatabase(data)) throw new Error('Le fichier JSON ne correspond pas au format attendu.')
      setDb(JSON.parse(JSON.stringify(data)) as Database)
    },
    [requireAction],
  )

  const changePassword = useCallback(
    (currentPassword: string, newPassword: string) => {
      const actor = requireActor()
      if (actor.password !== currentPassword) {
        throw new Error('Le mot de passe actuel est incorrect.')
      }
      if (newPassword.length < 4) {
        throw new Error('Le nouveau mot de passe doit contenir au moins 4 caractÃ¨res.')
      }
      if (newPassword === currentPassword) {
        throw new Error('Le nouveau mot de passe doit Ãªtre diffÃ©rent de lâ€™ancien.')
      }
      updateDb((draft) => {
        const target = draft.users.find((item) => item.id === actor.id)
        if (!target) throw new Error('Utilisateur introuvable.')
        target.password = newPassword
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Modification mot de passe',
            'Utilisateur',
            actor.id,
            '',
            'Mot de passe modifiÃ©',
            'Changement de mot de passe depuis Mon compte',
          ),
        )
      })
    },
    [requireActor, updateDb],
  )

  const recordAudit = useCallback(
    (
      action: string,
      entity: string,
      entityId: string,
      oldValue: string,
      newValue: string,
      reason: string,
    ) => {
      const actor = requireActor()
      updateDb((draft) => {
        draft.audit.unshift(
          makeAudit(actor.id, action, entity, entityId, oldValue, newValue, reason),
        )
      })
    },
    [requireActor, updateDb],
  )

  const recordPayment = useCallback(
    (input: NewPaymentInput) => {
      const actor = requireAction('payments.record')
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('Le montant reÃ§u doit Ãªtre supÃ©rieur Ã  zÃ©ro.')
      }

      const assignment = db.assignments.find((item) => item.id === input.assignmentId)
      if (!assignment) throw new Error('Affectation introuvable.')
      const due = db.dues.find((item) => item.id === input.dueId)
      if (!due) throw new Error('SÃ©lectionnez une Ã©chÃ©ance Ã  rÃ©gler.')
      if (due.status === 'waived') throw new Error('Cette Ã©chÃ©ance a Ã©tÃ© annulÃ©e.')

      const remaining = Math.max(0, due.expectedAmount - due.paidAmount)
      if (remaining <= 0) throw new Error('Cette Ã©chÃ©ance est dÃ©jÃ  entiÃ¨rement payÃ©e.')
      const amount = Math.min(input.amount, remaining)

      const payment: Payment = {
        id: uid('pay'),
        receiptNumber: nextReceiptNumber(db.payments, db.company.receiptPrefix),
        assignmentId: assignment.id,
        dueId: due.id,
        driverId: due.driverId,
        vehicleId: due.vehicleId,
        date: input.date || new Date().toISOString(),
        periodLabel: `${due.periodStart} â†’ ${due.periodEnd}`,
        expectedAmount: due.expectedAmount,
        amount,
        remainingAfter: Math.max(0, remaining - amount),
        method: input.method,
        receivedBy: actor.id,
        reference: input.reference,
        note: input.note,
      }

      updateDb((draft) => {
        const draftAssignment = draft.assignments.find((item) => item.id === input.assignmentId)
        if (!draftAssignment) throw new Error('Affectation introuvable.')
        const draftDue = draft.dues.find((item) => item.id === input.dueId)
        if (!draftDue) throw new Error('SÃ©lectionnez une Ã©chÃ©ance Ã  rÃ©gler.')
        if (draftDue.status === 'waived') throw new Error('Cette Ã©chÃ©ance a Ã©tÃ© annulÃ©e.')

        const draftRemaining = Math.max(0, draftDue.expectedAmount - draftDue.paidAmount)
        if (draftRemaining <= 0) throw new Error('Cette Ã©chÃ©ance est dÃ©jÃ  entiÃ¨rement payÃ©e.')
        const applied = Math.min(payment.amount, draftRemaining)
        const appliedPayment: Payment = {
          ...payment,
          amount: applied,
          remainingAfter: Math.max(0, draftRemaining - applied),
        }

        draft.payments.unshift(appliedPayment)
        draftDue.paidAmount += applied
        draftDue.status = draftDue.paidAmount >= draftDue.expectedAmount ? 'paid' : 'partial'

        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Enregistrement versement',
            'Versement',
            appliedPayment.id,
            '',
            `${appliedPayment.receiptNumber} â€” ${applied} ${draft.company.currency}`,
            input.note || `Versement de ${driverName(getDriver(draft, draftDue.driverId))}`,
          ),
        )
      })

      return payment
    },
    [db, requireAction, updateDb],
  )

  const generateDues = useCallback(
    (assignmentId: ID, untilDate: string) => {
      const actor = requireAction('assignments.manage')
      const assignment = db.assignments.find((item) => item.id === assignmentId)
      if (!assignment) throw new Error('Affectation introuvable.')
      if (assignment.status !== 'active') throw new Error('Cette affectation est terminÃ©e.')
      const existing = new Set(
        db.dues
          .filter((due) => due.assignmentId === assignmentId)
          .map((due) => localDayKey(due.dueDate)),
      )
      const drafts = buildDueSchedule(assignment, assignment.startDate, untilDate).filter(
        (item) => !existing.has(localDayKey(item.dueDate)),
      )

      updateDb((draft) => {
        const liveAssignment = draft.assignments.find((item) => item.id === assignmentId)
        if (!liveAssignment) throw new Error('Affectation introuvable.')
        if (liveAssignment.status !== 'active') throw new Error('Cette affectation est terminÃ©e.')
        const liveExisting = new Set(
          draft.dues
            .filter((due) => due.assignmentId === assignmentId)
            .map((due) => localDayKey(due.dueDate)),
        )
        let added = 0
        for (const item of drafts) {
          if (liveExisting.has(localDayKey(item.dueDate))) continue
          const due: Due = {
            id: uid('due'),
            assignmentId: liveAssignment.id,
            driverId: liveAssignment.driverId,
            vehicleId: liveAssignment.vehicleId,
            periodStart: item.periodStart,
            periodEnd: item.periodEnd,
            dueDate: item.dueDate,
            expectedAmount: item.expectedAmount,
            paidAmount: 0,
            status: 'pending',
            note: '',
          }
          draft.dues.push(due)
          liveExisting.add(localDayKey(item.dueDate))
          added += 1
        }
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'GÃ©nÃ©ration Ã©chÃ©ances',
            'Affectation',
            liveAssignment.id,
            '',
            `${added} Ã©chÃ©ance(s)`,
            `GÃ©nÃ©ration jusquâ€™au ${untilDate}`,
          ),
        )
      })
      return drafts.length
    },
    [db, requireAction, updateDb],
  )

  const waiveDue = useCallback(
    (dueId: ID, reason: string) => {
      const actor = requireAction('debts.manage')
      if (!reason.trim()) throw new Error('Un ajustement doit Ãªtre justifiÃ©.')
      updateDb((draft) => {
        const due = draft.dues.find((item) => item.id === dueId)
        if (!due) throw new Error('Ã‰chÃ©ance introuvable.')
        const before = due.status
        due.status = 'waived'
        due.note = reason
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Ajustement Ã©chÃ©ance',
            'Ã‰chÃ©ance',
            due.id,
            before,
            'AnnulÃ©e',
            reason,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const endAssignment = useCallback(
    (assignmentId: ID, endDate: string, reason: string) => {
      const actor = requireAction('assignments.manage')
      updateDb((draft) => {
        const assignment = draft.assignments.find((item) => item.id === assignmentId)
        if (!assignment) throw new Error('Affectation introuvable.')
        if (assignment.status !== 'active') throw new Error('Cette affectation est dÃ©jÃ  terminÃ©e.')
        assignment.status = 'ended'
        assignment.endDate = endDate
        assignment.notes = reason
        const vehicle = draft.vehicles.find((item) => item.id === assignment.vehicleId)
        if (vehicle && vehicle.status === 'in_service') vehicle.status = 'available'
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Fin affectation',
            'Affectation',
            assignment.id,
            assignment.number,
            'TerminÃ©e',
            reason,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const addExpense = useCallback(
    (input: NewExpenseInput) => {
      const actor = requireAction('expenses.manage')
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('Le montant de la dÃ©pense doit Ãªtre supÃ©rieur Ã  zÃ©ro.')
      }
      if (!input.description.trim()) throw new Error('La description est obligatoire.')
      updateDb((draft) => {
        const expense: Expense = {
          id: uid('exp'),
          reference: `DEP-${new Date().getFullYear()}-${String(draft.expenses.length + 1).padStart(4, '0')}`,
          date: input.date || new Date().toISOString(),
          category: input.category,
          amount: input.amount,
          vehicleId: input.vehicleId,
          driverId: input.driverId,
          description: input.description,
          paidBy: input.paidBy,
          method: input.method,
          receiptUrl: input.receiptUrl,
          notes: input.notes,
          userId: actor.id,
        }
        draft.expenses.unshift(expense)
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Enregistrement dÃ©pense',
            'DÃ©pense',
            expense.id,
            '',
            `${expense.reference} â€” ${expense.amount} ${draft.company.currency}`,
            expense.description,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const createAdvance = useCallback(
    (input: NewAdvanceInput) => {
      const actor = requireAction('advances.manage')
      if (!input.driverId) throw new Error('SÃ©lectionnez un chauffeur.')
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error("Le montant de l'avance doit Ãªtre supÃ©rieur Ã  zÃ©ro.")
      }
      updateDb((draft) => {
        const advance: Advance = {
          id: uid('adv'),
          reference: nextAdvanceReference(draft.advances),
          driverId: input.driverId,
          date: input.date || new Date().toISOString(),
          amount: input.amount,
          reason: input.reason,
          repaymentMode: input.repaymentMode,
          installments: input.installments,
          repaidAmount: 0,
          status: 'open',
          note: input.note,
          userId: actor.id,
        }
        draft.advances.unshift(advance)
        const entry: TreasuryEntry = {
          id: uid('tre'),
          date: advance.date,
          type: 'out',
          category: 'Avance chauffeur',
          amount: advance.amount,
          method: 'cash',
          reference: advance.reference,
          description: `Avance Ã  ${driverName(getDriver(draft, advance.driverId))}`,
          userId: actor.id,
        }
        draft.treasuryEntries.unshift(entry)
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'CrÃ©ation avance',
            'Avance',
            advance.id,
            '',
            `${advance.amount} ${draft.company.currency}`,
            advance.reason,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const repayAdvance = useCallback(
    (input: NewRepaymentInput) => {
      const actor = requireAction('advances.manage')
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('Le montant du remboursement doit Ãªtre supÃ©rieur Ã  zÃ©ro.')
      }
      updateDb((draft) => {
        const advance = draft.advances.find((item) => item.id === input.advanceId)
        if (!advance) throw new Error('Avance introuvable.')
        const balance = advanceBalance(advance)
        if (balance <= 0) throw new Error('Cette avance est dÃ©jÃ  soldÃ©e.')
        const amount = Math.min(input.amount, balance)
        const repayment: AdvanceRepayment = {
          id: uid('ar'),
          advanceId: advance.id,
          driverId: advance.driverId,
          date: input.date || new Date().toISOString(),
          amount,
          method: input.method,
          note: input.note,
          userId: actor.id,
        }
        draft.advanceRepayments.unshift(repayment)
        advance.repaidAmount += amount
        if (advance.repaidAmount >= advance.amount) advance.status = 'closed'
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Remboursement avance',
            'Avance',
            advance.id,
            String(advance.repaidAmount - amount),
            String(advance.repaidAmount),
            input.note,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const reportBreakdown = useCallback(
    (input: NewBreakdownInput) => {
      const actor = requireAction('breakdown.report')
      if (!input.vehicleId) throw new Error('SÃ©lectionnez un vÃ©hicule.')
      if (!input.description.trim()) throw new Error('DÃ©crivez le problÃ¨me constatÃ©.')
      updateDb((draft) => {
        const breakdown: Breakdown = {
          id: uid('brk'),
          vehicleId: input.vehicleId,
          driverId: input.driverId,
          reportedAt: input.reportedAt || new Date().toISOString(),
          description: input.description,
          severity: input.severity,
          photo: input.photo,
          mileage: input.mileage,
          status: 'open',
          userId: actor.id,
        }
        draft.breakdowns.unshift(breakdown)
        const vehicle = draft.vehicles.find((item) => item.id === input.vehicleId)
        if (vehicle && (input.severity === 'high' || input.severity === 'critical')) {
          vehicle.status = 'maintenance'
        }
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'DÃ©claration panne',
            'Panne',
            breakdown.id,
            '',
            input.severity,
            `${vehicleLabel(getVehicle(draft, input.vehicleId))} â€” ${input.description}`,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const addRepair = useCallback(
    (input: NewRepairInput) => {
      const actor = requireAction('maintenance.manage')
      updateDb((draft) => {
        const repair: Repair = {
          id: uid('rep'),
          breakdownId: input.breakdownId,
          vehicleId: input.vehicleId,
          garage: input.garage,
          diagnosis: input.diagnosis,
          estimatedCost: input.estimatedCost,
          actualCost: input.actualCost,
          startDate: input.startDate,
          endDate: input.endDate,
          parts: input.parts,
          notes: input.notes,
          status: input.status,
          userId: actor.id,
        }
        draft.repairs.unshift(repair)

        const breakdown = draft.breakdowns.find((item) => item.id === input.breakdownId)
        if (breakdown) {
          if (input.status === 'planned') breakdown.status = 'diagnosed'
          else if (input.status === 'in_progress') breakdown.status = 'repairing'
          else {
            breakdown.status = 'repaired'
            const vehicle = draft.vehicles.find((item) => item.id === input.vehicleId)
            if (vehicle && vehicle.status === 'maintenance') vehicle.status = 'available'
          }
        }

        if (input.status === 'done' && input.actualCost > 0) {
          const expense: Expense = {
            id: uid('exp'),
            reference: `DEP-${new Date().getFullYear()}-${String(draft.expenses.length + 1).padStart(4, '0')}`,
            date: input.endDate || new Date().toISOString(),
            category: 'repair',
            amount: input.actualCost,
            vehicleId: input.vehicleId,
            driverId: '',
            description: `RÃ©paration ${repair.garage} â€” ${repair.diagnosis}`,
            paidBy: repair.garage,
            method: 'cash',
            receiptUrl: '',
            notes: 'DÃ©pense gÃ©nÃ©rÃ©e depuis la fiche de rÃ©paration.',
            userId: actor.id,
          }
          draft.expenses.unshift(expense)
        }

        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Enregistrement rÃ©paration',
            'RÃ©paration',
            repair.id,
            '',
            `${repair.status} â€” ${repair.actualCost} ${draft.company.currency}`,
            repair.diagnosis,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const addMileage = useCallback(
    (input: NewMileageInput) => {
      const actor = requireAction('mileage.manage')
      if (!input.vehicleId) throw new Error('SÃ©lectionnez un vÃ©hicule.')
      if (!Number.isFinite(input.mileage) || input.mileage < 0) {
        throw new Error('Le kilomÃ©trage doit Ãªtre positif.')
      }
      updateDb((draft) => {
        const vehicle = draft.vehicles.find((item) => item.id === input.vehicleId)
        if (!vehicle) throw new Error('VÃ©hicule introuvable.')
        if (input.mileage < vehicle.mileage) {
          throw new Error(
            `Le kilomÃ©trage saisi (${input.mileage}) est infÃ©rieur au dernier relevÃ© (${vehicle.mileage}).`,
          )
        }
        const log: MileageLog = {
          id: uid('mil'),
          vehicleId: input.vehicleId,
          driverId: input.driverId,
          date: input.date || new Date().toISOString(),
          mileage: input.mileage,
          note: input.note,
          userId: actor.id,
        }
        draft.mileageLogs.unshift(log)
        vehicle.mileage = input.mileage
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'RelevÃ© kilomÃ©trique',
            'VÃ©hicule',
            vehicle.id,
            '',
            `${input.mileage} km`,
            input.note,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const addMaintenanceTask = useCallback(
    (input: NewMaintenanceInput) => {
      const actor = requireAction('mileage.manage')
      updateDb((draft) => {
        const task: MaintenanceTask = {
          id: uid('mnt'),
          vehicleId: input.vehicleId,
          type: input.type,
          title: input.title,
          dueMileage: input.dueMileage,
          dueDate: input.dueDate,
          doneAt: '',
          status: 'planned',
          notes: input.notes,
          userId: actor.id,
        }
        draft.maintenance.unshift(task)
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Programmation entretien',
            'Entretien',
            task.id,
            '',
            task.title,
            input.notes,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const completeMaintenance = useCallback(
    (taskId: ID) => {
      const actor = requireAction('mileage.manage')
      updateDb((draft) => {
        const task = draft.maintenance.find((item) => item.id === taskId)
        if (!task) throw new Error('Entretien introuvable.')
        task.status = 'done'
        task.doneAt = new Date().toISOString()
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Entretien effectuÃ©',
            'Entretien',
            task.id,
            'PlanifiÃ©',
            'EffectuÃ©',
            task.title,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const addDocument = useCallback(
    (input: NewDocumentInput) => {
      const actor = requireAction('documents.manage')
      if (!input.title.trim()) throw new Error('Le titre du document est obligatoire.')
      updateDb((draft) => {
        const document: Document = {
          id: uid('doc'),
          type: input.type,
          title: input.title,
          reference: input.reference,
          driverId: input.driverId,
          vehicleId: input.vehicleId,
          issuedAt: input.issuedAt,
          expiresAt: input.expiresAt,
          fileUrl: input.fileUrl,
          notes: input.notes,
          createdAt: new Date().toISOString(),
        }
        draft.documents.unshift(document)
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Ajout document',
            'Document',
            document.id,
            '',
            document.title,
            input.notes,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const addTreasuryEntry = useCallback(
    (input: NewTreasuryInput) => {
      const actor = requireAction('treasury.manage')
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('Le montant doit Ãªtre supÃ©rieur Ã  zÃ©ro.')
      }
      updateDb((draft) => {
        const entry: TreasuryEntry = {
          id: uid('tre'),
          date: input.date || new Date().toISOString(),
          type: input.type,
          category: input.category,
          amount: input.amount,
          method: input.method,
          reference: input.reference,
          description: input.description,
          userId: actor.id,
        }
        draft.treasuryEntries.unshift(entry)
        draft.audit.unshift(
          makeAudit(
            actor.id,
            input.type === 'in' ? 'EntrÃ©e trÃ©sorerie' : 'Sortie trÃ©sorerie',
            'TrÃ©sorerie',
            entry.id,
            '',
            `${entry.amount} ${draft.company.currency}`,
            entry.description,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const saveCashSession = useCallback(
    (input: CashSessionInput) => {
      const actor = requireAction('treasury.manage')
      updateDb((draft) => {
        const session: CashSession = {
          id: uid('cash'),
          date: input.date,
          openingAmount: input.openingAmount,
          closingAmount: input.realAmount,
          theoreticalAmount: input.theoreticalAmount,
          realAmount: input.realAmount,
          difference: input.realAmount - input.theoreticalAmount,
          note: input.note,
          status: 'closed',
          userId: actor.id,
        }
        draft.cashSessions.unshift(session)
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'ClÃ´ture de caisse',
            'Caisse',
            session.id,
            String(session.theoreticalAmount),
            String(session.realAmount),
            input.note,
          ),
        )
      })
    },
    [requireAction, updateDb],
  )

  const value = useMemo<DataContextValue>(
    () => ({
      db,
      currentUser,
      currentUserId,
      login,
      logout,
      changePassword,
      updateDb,
      resetDb,
      importDb,
      recordAudit,
      recordPayment,
      generateDues,
      waiveDue,
      endAssignment,
      addExpense,
      createAdvance,
      repayAdvance,
      reportBreakdown,
      addRepair,
      addMileage,
      addMaintenanceTask,
      completeMaintenance,
      addDocument,
      addTreasuryEntry,
      saveCashSession,
    }),
    [
      db,
      currentUser,
      currentUserId,
      login,
      logout,
      changePassword,
      updateDb,
      resetDb,
      importDb,
      recordAudit,
      recordPayment,
      generateDues,
      waiveDue,
      endAssignment,
      addExpense,
      createAdvance,
      repayAdvance,
      reportBreakdown,
      addRepair,
      addMileage,
      addMaintenanceTask,
      completeMaintenance,
      addDocument,
      addTreasuryEntry,
      saveCashSession,
    ],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataContextValue {
  const context = useContext(DataContext)
  if (!context) throw new Error('useData doit Ãªtre utilisÃ© dans DataProvider')
  return context
}

