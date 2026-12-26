import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { isForgeConfigured } from '../config/env'
import { createEmptyDatabase, isDatabase } from '../lib/db'
import { nextAdvanceReference, nextReceiptNumber, uid } from '../lib/ids'
import { forgeAuth } from '../services/forge/auth'
import {
  clearIdRemap,
  loadRemoteDatabase,
  normalizeUserRow,
  syncDatabase,
  updateUserPassword,
} from '../services/forge/database'
import { forgeTokenStorage } from '../services/forge/token-storage'
import {
  buildBreakdownAlertMessage,
  enqueueTelegramBreakdownAlert,
  flushTelegramOutbox,
} from '../services/breakdown-alerts'
import { can } from '../lib/permissions'
import type { ActionKey } from '../lib/permissions'
import {
  advanceBalance,
  allocateAmount,
  appendMissingDues,
  driverName,
  DUE_HORIZON_DAYS,
  dueHorizon,
  dueRemaining,
  getDriver,
  getOpenDues,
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
  /** Échéance à solder en premier ; le reste du montant va aux plus anciennes. */
  dueId?: ID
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
  isSyncing: boolean
  syncError: string | null
  clearSyncError: () => void
  login: (email: string, password: string, remember?: boolean) => Promise<User>
  logout: () => void
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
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
  /** Un versement réparti sur plusieurs échéances crée une ligne par échéance. */
  recordPayment: (input: NewPaymentInput) => Payment[]
  generateDues: (assignmentId: ID, untilDate: string) => number
  waiveDue: (dueId: ID, reason: string) => void
  /** Renvoie le nombre d'échéances futures annulées. */
  endAssignment: (assignmentId: ID, endDate: string, reason: string) => number
  addExpense: (input: NewExpenseInput) => void
  createAdvance: (input: NewAdvanceInput) => void
  repayAdvance: (input: NewRepaymentInput) => void
  reportBreakdown: (input: NewBreakdownInput) => Breakdown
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

export function DataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database>(() => createEmptyDatabase())
  const [currentUserId, setCurrentUserId] = useState<ID | null>(null)
  const [sessionUser, setSessionUser] = useState<User | null>(null)
  const [isReady, setIsReady] = useState(() => !forgeTokenStorage.get())
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)
  const dbRef = useRef(db)
  const lastSyncedRef = useRef<Database>(db)
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve())
  const pendingSyncsRef = useRef(0)

  const applyDb = useCallback((next: Database) => {
    dbRef.current = next
    setDb(next)
  }, [])

  const enqueueSync = useCallback((next: Database) => {
    pendingSyncsRef.current += 1
    setIsSyncing(true)
    setSyncError(null)

    syncQueueRef.current = syncQueueRef.current
      .then(async () => {
        const base = lastSyncedRef.current
        const synced = await syncDatabase(base, next)
        lastSyncedRef.current = synced
        if (dbRef.current === next) applyDb(synced)
      })
      .catch(async (error: unknown) => {
        const message =
          error instanceof Error ? error.message : 'Synchronisation Forge impossible.'
        try {
          lastSyncedRef.current = await loadRemoteDatabase()
        } catch {
          // Keep the previous checkpoint if Forge cannot be read right now.
        }
        setSyncError(message)
      })
      .finally(() => {
        pendingSyncsRef.current -= 1
        if (pendingSyncsRef.current === 0) setIsSyncing(false)
      })
  }, [applyDb])

  useEffect(() => {
    let active = true

    async function restore() {
      if (!forgeTokenStorage.get()) {
        setIsReady(true)
        return
      }

      if (!isForgeConfigured) {
        forgeAuth.logout()
        setIsReady(true)
        return
      }

      try {
        const profileRow = await forgeAuth.me<Record<string, unknown>>()
        const profile = normalizeUserRow(profileRow)
        const remote = await loadRemoteDatabase()
        if (!active) return

        const user =
          remote.users.find((item) => item.id === profile.id) ??
          remote.users.find(
            (item) => item.email.trim().toLowerCase() === profile.email.trim().toLowerCase(),
          ) ??
          profile

        applyDb(remote)
        lastSyncedRef.current = remote
        setSessionUser(user)
        setCurrentUserId(user.id)
      } catch {
        forgeAuth.logout()
        if (!active) return
        const empty = createEmptyDatabase()
        applyDb(empty)
        lastSyncedRef.current = empty
        setSessionUser(null)
        setCurrentUserId(null)
      } finally {
        if (active) setIsReady(true)
      }
    }

    void restore()

    return () => {
      active = false
    }
  }, [applyDb])

  const currentUser = useMemo(
    () =>
      db.users.find((user) => user.id === currentUserId && user.status === 'active') ??
      (sessionUser?.id === currentUserId && sessionUser.status === 'active' ? sessionUser : null),
    [db.users, currentUserId, sessionUser],
  )

  const login = useCallback(
    async (email: string, password: string, remember = true) => {
      if (!isForgeConfigured) {
        throw new Error(
          "Forge Console n'est pas configure. Renseignez VITE_FORGE_PROJECT_KEY et VITE_FORGE_API_KEY.",
        )
      }

      const normalizedEmail = email.trim().toLowerCase()
      const session = await forgeAuth.login<Record<string, unknown>>(
        { email: normalizedEmail, password },
        remember,
      )

      let profileRow = session.user ?? null
      try {
        profileRow = await forgeAuth.me<Record<string, unknown>>()
      } catch {
        profileRow = session.user ?? null
      }

      const profile = profileRow ? normalizeUserRow(profileRow) : null
      let remote: Database
      try {
        remote = await loadRemoteDatabase()
      } catch (error) {
        forgeAuth.logout()
        throw error
      }
      const user =
        (profile ? remote.users.find((item) => item.id === profile.id) : undefined) ??
        remote.users.find(
          (item) => item.email.trim().toLowerCase() === normalizedEmail,
        ) ??
        profile

      if (!user) throw new Error('Profil utilisateur introuvable.')
      if (user.status !== 'active') {
        throw new Error('Ce compte est désactivé. Contactez un administrateur.')
      }

      applyDb(remote)
      lastSyncedRef.current = remote
      setSessionUser(user)
      setCurrentUserId(user.id)
      return user
    },
    [applyDb],
  )

  const logout = useCallback(() => {
    forgeAuth.logout()
    clearIdRemap()
    const empty = createEmptyDatabase()
    applyDb(empty)
    lastSyncedRef.current = empty
    setSessionUser(null)
    setCurrentUserId(null)
    setSyncError(null)
  }, [applyDb])

  const clearSyncError = useCallback(() => setSyncError(null), [])


  useEffect(() => {
    if (!isReady) return
    void flushTelegramOutbox()
    const handleOnline = () => {
      void flushTelegramOutbox()
    }
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [isReady])

  const requireActor = useCallback((): User => {
    if (!currentUser) {
      throw new Error('Votre session a expiré. Veuillez vous reconnecter.')
    }
    return currentUser
  }, [currentUser])

  const requireAction = useCallback(
    (action: ActionKey): User => {
      const actor = requireActor()
      if (!can(actor.role, action)) {
        throw new Error(
          `Votre rôle (${actor.role}) ne vous autorise pas à effectuer cette action.`,
        )
      }
      return actor
    },
    [requireActor],
  )

  const updateDb = useCallback(
    (updater: (draft: Database) => void) => {
      const draft = cloneDatabase(dbRef.current)
      updater(draft)
      applyDb(draft)
      enqueueSync(draft)
    },
    [applyDb, enqueueSync],
  )

  // Génération automatique : à l'ouverture puis toutes les heures, chaque affectation
  // active reçoit ses échéances jusqu'à aujourd'hui + l'horizon (sans dépasser la fin).
  const canAutoGenerate = Boolean(
    currentUser &&
      (can(currentUser.role, 'assignments.manage') || can(currentUser.role, 'payments.record')),
  )
  const autoUserId = currentUser?.id ?? ''

  useEffect(() => {
    if (!isReady || !canAutoGenerate) return

    const topUp = () => {
      const current = dbRef.current
      const today = localDayKey(new Date())
      const pending = current.assignments.filter((assignment) => {
        if (assignment.status !== 'active') return false
        const probe = { ...current, dues: current.dues.filter((due) => due.assignmentId === assignment.id) }
        return appendMissingDues(probe, assignment, dueHorizon(assignment, today)).length > 0
      })
      if (pending.length === 0) return

      updateDb((draft) => {
        let added = 0
        for (const { id } of pending) {
          const assignment = draft.assignments.find((item) => item.id === id)
          if (!assignment || assignment.status !== 'active') continue
          added += appendMissingDues(draft, assignment, dueHorizon(assignment, today)).length
        }
        if (added === 0) return
        draft.audit.unshift(
          makeAudit(
            autoUserId,
            'Génération automatique échéances',
            'Affectation',
            '',
            '',
            `${added} échéance(s) sur ${pending.length} affectation(s)`,
            `Génération automatique jusqu’à J+${DUE_HORIZON_DAYS}`,
          ),
        )
      })
    }

    topUp()
    const timer = window.setInterval(topUp, 60 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [isReady, canAutoGenerate, autoUserId, updateDb])

  const resetDb = useCallback(() => {
    requireAction('data.reset')
    const next = createEmptyDatabase()
    next.company = { ...dbRef.current.company }
    next.users = dbRef.current.users.map((user) => ({ ...user, driverId: undefined }))
    applyDb(next)
    enqueueSync(next)
  }, [applyDb, enqueueSync, requireAction])

  const importDb = useCallback(
    (data: Database) => {
      requireAction('settings.manage')
      if (!isDatabase(data)) throw new Error('Le fichier JSON ne correspond pas au format attendu.')
      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      const collections = [
        data.users,
        data.drivers,
        data.vehicles,
        data.assignments,
        data.dues,
        data.payments,
        data.expenses,
        data.advances,
        data.advanceRepayments,
        data.breakdowns,
        data.repairs,
        data.mileageLogs,
        data.maintenance,
        data.documents,
        data.treasuryEntries,
        data.cashSessions,
        data.audit,
        data.gpsPositions ?? [],
      ]
      if (collections.some((items) => items.some((item) => !uuidPattern.test(item.id)))) {
        throw new Error(
          "Cette sauvegarde utilise d'anciens identifiants. Elle est incompatible avec la base Forge (UUID).",
        )
      }
      const next = JSON.parse(JSON.stringify(data)) as Database
      if (!Array.isArray(next.gpsPositions)) next.gpsPositions = []
      applyDb(next)
      enqueueSync(next)
    },
    [applyDb, enqueueSync, requireAction],
  )

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const actor = requireActor()
      if (newPassword.length < 4) {
        throw new Error('Le nouveau mot de passe doit contenir au moins 4 caractères.')
      }
      if (newPassword === currentPassword) {
        throw new Error('Le nouveau mot de passe doit être différent de l’ancien.')
      }

      await forgeAuth.login(
        { email: actor.email.trim().toLowerCase(), password: currentPassword },
        true,
      )
      await updateUserPassword(actor.id, newPassword)

      updateDb((draft) => {
        const target = draft.users.find((item) => item.id === actor.id)
        if (target) target.password = ''
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Modification mot de passe',
            'Utilisateur',
            actor.id,
            '',
            'Mot de passe modifié',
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
    (input: NewPaymentInput): Payment[] => {
      const actor = requireAction('payments.record')
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('Le montant reçu doit être supérieur à zéro.')
      }

      let created: Payment[] = []
      updateDb((draft) => {
        const assignment = draft.assignments.find((item) => item.id === input.assignmentId)
        if (!assignment) throw new Error('Affectation introuvable.')
        const openDues = getOpenDues(draft, assignment.id)
        if (openDues.length === 0) throw new Error('Aucune échéance à régler pour cette affectation.')
        if (input.dueId && !openDues.some((due) => due.id === input.dueId)) {
          throw new Error('Cette échéance est déjà réglée ou annulée.')
        }

        const { allocations, leftover } = allocateAmount(openDues, input.amount, input.dueId)
        if (leftover > 0) {
          const totalOpen = openDues.reduce((total, due) => total + dueRemaining(due), 0)
          throw new Error(
            `Le montant dépasse le total restant dû (${totalOpen} ${draft.company.currency}).`,
          )
        }

        const base = nextReceiptNumber(draft.payments, draft.company.receiptPrefix)
        const date = input.date || new Date().toISOString()
        created = allocations.map(({ due, amount }, index) => {
          const remaining = dueRemaining(due)
          const payment: Payment = {
            id: uid('pay'),
            receiptNumber: index === 0 ? base : `${base}/${index + 1}`,
            assignmentId: assignment.id,
            dueId: due.id,
            driverId: due.driverId,
            vehicleId: due.vehicleId,
            date,
            periodLabel: `${due.periodStart} → ${due.periodEnd}`,
            expectedAmount: due.expectedAmount,
            amount,
            remainingAfter: Math.max(0, remaining - amount),
            method: input.method,
            receivedBy: actor.id,
            reference: input.reference,
            note: input.note,
          }
          due.paidAmount += amount
          due.status = due.paidAmount >= due.expectedAmount ? 'paid' : 'partial'
          return payment
        })
        draft.payments.unshift(...[...created].reverse())

        const total = allocations.reduce((sum, item) => sum + item.amount, 0)
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Enregistrement versement',
            'Versement',
            created[0].id,
            '',
            `${base} — ${total} ${draft.company.currency}` +
              (created.length > 1 ? ` réparti sur ${created.length} échéances` : ''),
            input.note || `Versement de ${driverName(getDriver(draft, assignment.driverId))}`,
          ),
        )
      })

      return created
    },
    [requireAction, updateDb],
  )

  const generateDues = useCallback(
    (assignmentId: ID, untilDate: string) => {
      const actor = requireAction('assignments.manage')
      let added = 0
      updateDb((draft) => {
        const assignment = draft.assignments.find((item) => item.id === assignmentId)
        if (!assignment) throw new Error('Affectation introuvable.')
        if (assignment.status !== 'active') throw new Error('Cette affectation est terminée.')
        added = appendMissingDues(draft, assignment, untilDate).length
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Génération échéances',
            'Affectation',
            assignment.id,
            '',
            `${added} échéance(s)`,
            `Génération jusqu’au ${untilDate}`,
          ),
        )
      })
      return added
    },
    [requireAction, updateDb],
  )

  const waiveDue = useCallback(
    (dueId: ID, reason: string) => {
      const actor = requireAction('debts.manage')
      if (!reason.trim()) throw new Error('Un ajustement doit être justifié.')
      updateDb((draft) => {
        const due = draft.dues.find((item) => item.id === dueId)
        if (!due) throw new Error('Échéance introuvable.')
        const before = due.status
        due.status = 'waived'
        due.note = reason
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Ajustement échéance',
            'Échéance',
            due.id,
            before,
            'Annulée',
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
      let waived = 0
      updateDb((draft) => {
        const assignment = draft.assignments.find((item) => item.id === assignmentId)
        if (!assignment) throw new Error('Affectation introuvable.')
        if (assignment.status !== 'active') throw new Error('Cette affectation est déjà terminée.')
        assignment.status = 'ended'
        assignment.endDate = endDate
        assignment.notes = reason
        const vehicle = draft.vehicles.find((item) => item.id === assignment.vehicleId)
        if (vehicle && vehicle.status === 'in_service') vehicle.status = 'available'

        // Les échéances qui commencent après la fin et n'ont rien reçu ne sont plus dues.
        const endKey = localDayKey(endDate)
        for (const due of draft.dues) {
          if (
            due.assignmentId === assignment.id &&
            due.status !== 'waived' &&
            due.paidAmount === 0 &&
            localDayKey(due.periodStart) > endKey
          ) {
            due.status = 'waived'
            due.note = `Affectation terminée le ${endKey}`
            waived += 1
          }
        }

        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Fin affectation',
            'Affectation',
            assignment.id,
            assignment.number,
            waived ? `Terminée — ${waived} échéance(s) future(s) annulée(s)` : 'Terminée',
            reason,
          ),
        )
      })
      return waived
    },
    [requireAction, updateDb],
  )

  const addExpense = useCallback(
    (input: NewExpenseInput) => {
      const actor = requireAction('expenses.manage')
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('Le montant de la dépense doit être supérieur à zéro.')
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
            'Enregistrement dépense',
            'Dépense',
            expense.id,
            '',
            `${expense.reference} — ${expense.amount} ${draft.company.currency}`,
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
      if (!input.driverId) throw new Error('Sélectionnez un chauffeur.')
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error("Le montant de l'avance doit être supérieur à zéro.")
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
          description: `Avance à ${driverName(getDriver(draft, advance.driverId))}`,
          userId: actor.id,
        }
        draft.treasuryEntries.unshift(entry)
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Création avance',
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
        throw new Error('Le montant du remboursement doit être supérieur à zéro.')
      }
      updateDb((draft) => {
        const advance = draft.advances.find((item) => item.id === input.advanceId)
        if (!advance) throw new Error('Avance introuvable.')
        const balance = advanceBalance(advance)
        if (balance <= 0) throw new Error('Cette avance est déjà soldée.')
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
      if (!input.vehicleId) throw new Error('Sélectionnez un véhicule.')
      if (!input.description.trim()) throw new Error('Décrivez le problème constaté.')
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
      updateDb((draft) => {
        draft.breakdowns.unshift(breakdown)
        const vehicle = draft.vehicles.find((item) => item.id === input.vehicleId)
        if (vehicle && (input.severity === 'high' || input.severity === 'critical')) {
          vehicle.status = 'maintenance'
        }
        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Déclaration panne',
            'Panne',
            breakdown.id,
            '',
            input.severity,
            `${vehicleLabel(getVehicle(draft, input.vehicleId))} — ${input.description}`,
          ),
        )
      })
      const company = dbRef.current.company
      if (company.telegramAlertsEnabled) {
        enqueueTelegramBreakdownAlert(
          buildBreakdownAlertMessage({
            breakdown,
            vehicle: getVehicle(dbRef.current, breakdown.vehicleId),
            driver: getDriver(dbRef.current, breakdown.driverId),
            company,
            reportedBy: actor.name,
          }),
          breakdown.id,
          company.telegramChatId,
        )
      }
      return breakdown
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
            description: `Réparation ${repair.garage} — ${repair.diagnosis}`,
            paidBy: repair.garage,
            method: 'cash',
            receiptUrl: '',
            notes: 'Dépense générée depuis la fiche de réparation.',
            userId: actor.id,
          }
          draft.expenses.unshift(expense)
        }

        draft.audit.unshift(
          makeAudit(
            actor.id,
            'Enregistrement réparation',
            'Réparation',
            repair.id,
            '',
            `${repair.status} — ${repair.actualCost} ${draft.company.currency}`,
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
      if (!input.vehicleId) throw new Error('Sélectionnez un véhicule.')
      if (!Number.isFinite(input.mileage) || input.mileage < 0) {
        throw new Error('Le kilométrage doit être positif.')
      }
      updateDb((draft) => {
        const vehicle = draft.vehicles.find((item) => item.id === input.vehicleId)
        if (!vehicle) throw new Error('Véhicule introuvable.')
        if (input.mileage < vehicle.mileage) {
          throw new Error(
            `Le kilométrage saisi (${input.mileage}) est inférieur au dernier relevé (${vehicle.mileage}).`,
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
            'Relevé kilométrique',
            'Véhicule',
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
            'Entretien effectué',
            'Entretien',
            task.id,
            'Planifié',
            'Effectué',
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
        throw new Error('Le montant doit être supérieur à zéro.')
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
            input.type === 'in' ? 'Entrée trésorerie' : 'Sortie trésorerie',
            'Trésorerie',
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
            'Clôture de caisse',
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
      isSyncing,
      syncError,
      clearSyncError,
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
      isSyncing,
      syncError,
      clearSyncError,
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

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f7fb] px-6 text-center dark:bg-[#121723]">
        <div>
          <span className="mx-auto block h-10 w-10 animate-spin border-2 border-primary border-t-transparent" />
          <p className="mt-4 text-sm font-semibold text-dark dark:text-white">
            Connexion à Forge Console...
          </p>
          <p className="mt-1 text-xs text-body dark:text-body-dark">
            Chargement des données de l'agence.
          </p>
        </div>
      </div>
    )
  }

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataContextValue {
  const context = useContext(DataContext)
  if (!context) throw new Error('useData doit être utilisé dans DataProvider')
  return context
}

