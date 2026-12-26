import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FiAlertTriangle,
  FiCheck,
  FiCheckCircle,
  FiDollarSign,
  FiList,
  FiPrinter,
  FiSearch,
  FiUsers,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import {
  driverName,
  dueRemaining,
  getDriver,
  getOpenDues,
  getVehicle,
  localDayKey,
} from '../../../lib/domain'
import { formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import { openReceipt } from '../../../lib/receipt'
import type { Assignment, Driver, Payment, PaymentMethod, Vehicle } from '../../../types'

interface CollectionRow {
  assignment: Assignment
  driver?: Driver
  vehicle?: Vehicle
  /** Reste dû sur les échéances du jour. */
  today: number
  /** Reste dû sur les échéances passées. */
  overdue: number
  overdueCount: number
  /** Total des échéances ouvertes, futures comprises (plafond d'un versement). */
  totalOpen: number
}

export default function QuickCollectionPage() {
  const { db, currentUser, recordPayment } = useData()
  const { notify } = useToast()
  const canRecord = currentUser ? can(currentUser.role, 'payments.record') : false
  const currency = db.company.currency
  const today = localDayKey(new Date())

  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [defaultMethod, setDefaultMethod] = useState<PaymentMethod>('cash')
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [methods, setMethods] = useState<Record<string, PaymentMethod>>({})
  const [collected, setCollected] = useState<Record<string, Payment[]>>({})

  const rows = useMemo<CollectionRow[]>(() => {
    return db.assignments
      .filter((assignment) => assignment.status === 'active')
      .map((assignment) => {
        const open = getOpenDues(db, assignment.id)
        let todayRemaining = 0
        let overdue = 0
        let overdueCount = 0
        for (const due of open) {
          const key = localDayKey(due.dueDate)
          if (key === today) todayRemaining += dueRemaining(due)
          else if (key < today) {
            overdue += dueRemaining(due)
            overdueCount += 1
          }
        }
        return {
          assignment,
          driver: getDriver(db, assignment.driverId),
          vehicle: getVehicle(db, assignment.vehicleId),
          today: todayRemaining,
          overdue,
          overdueCount,
          totalOpen: open.reduce((total, due) => total + dueRemaining(due), 0),
        }
      })
      .sort((a, b) => b.overdue + b.today - (a.overdue + a.today))
  }, [db, today])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (!showAll && row.today + row.overdue <= 0 && !collected[row.assignment.id]) return false
      if (!term) return true
      return [driverName(row.driver), row.vehicle?.plate ?? '', row.assignment.number]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [rows, search, showAll, collected])

  const stats = useMemo(() => {
    const expectedToday = db.dues
      .filter((due) => localDayKey(due.dueDate) === today && due.status !== 'waived')
      .reduce((total, due) => total + due.expectedAmount, 0)
    const receivedToday = db.payments
      .filter((payment) => localDayKey(payment.date) === today)
      .reduce((total, payment) => total + payment.amount, 0)
    return {
      expectedToday,
      receivedToday,
      overdue: rows.reduce((total, row) => total + row.overdue, 0),
      toSee: rows.filter((row) => row.today + row.overdue > 0).length,
    }
  }, [db, rows, today])

  const collect = (row: CollectionRow) => {
    const id = row.assignment.id
    const amount = Number(amounts[id] ?? row.today + row.overdue)
    if (!Number.isFinite(amount) || amount <= 0) {
      notify('Saisissez un montant supérieur à zéro.', 'error')
      return
    }
    try {
      const payments = recordPayment({
        assignmentId: id,
        amount,
        method: methods[id] ?? defaultMethod,
        reference: '',
        note: 'Encaissement rapide',
        date: todayISO(),
      })
      setCollected((current) => ({ ...current, [id]: payments }))
      setAmounts((current) => {
        const next = { ...current }
        delete next[id]
        return next
      })
      notify(
        `${driverName(row.driver)} : ${formatMoney(amount, currency)} encaissé — reçu ${payments[0].receiptNumber}.`,
      )
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Encaissement impossible.', 'error')
    }
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Finances"
        title="Encaissement rapide"
        subtitle="Les chauffeurs attendus aujourd’hui et ceux en retard. Le montant proposé solde le jour et les retards ; il est réparti automatiquement de l’échéance la plus ancienne à la plus récente."
        actions={
          <Link to="/app/versements" className="btn-ghost-root">
            <FiList className="h-4 w-4" />
            Historique des versements
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Attendu aujourd'hui" value={formatMoney(stats.expectedToday, currency)} icon={FiDollarSign} tone="primary" />
        <StatCard label="Encaissé aujourd'hui" value={formatMoney(stats.receivedToday, currency)} icon={FiCheckCircle} tone="success" />
        <StatCard label="Retards à récupérer" value={formatMoney(stats.overdue, currency)} icon={FiAlertTriangle} tone="danger" />
        <StatCard label="Chauffeurs à voir" value={formatNumber(stats.toSee)} icon={FiUsers} tone="neutral" hint="Avec un montant dû aujourd'hui" />
      </div>

      <div className="card-root">
        <div className="grid grid-cols-1 gap-3 border-b border-stroke/70 p-4 dark:border-[#2C303B] lg:grid-cols-[1fr_200px_auto] lg:items-center">
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un chauffeur, une plaque..."
              className="input-root pl-9"
            />
          </div>
          <select
            className="input-root"
            value={defaultMethod}
            onChange={(event) => setDefaultMethod(event.target.value as PaymentMethod)}
            aria-label="Mode de paiement par défaut"
          >
            <option value="cash">Par défaut : Espèces</option>
            <option value="mobile">Par défaut : Mobile Money</option>
            <option value="transfer">Par défaut : Virement</option>
            <option value="other">Par défaut : Autre</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-semibold text-body dark:text-body-dark">
            <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
            Afficher toutes les affectations
          </label>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={FiCheckCircle}
            title={rows.length === 0 ? 'Aucune affectation active' : 'Tout est encaissé pour aujourd’hui'}
            description={
              rows.length === 0
                ? 'Créez une affectation pour commencer à encaisser.'
                : 'Aucun chauffeur n’a de montant dû aujourd’hui ni de retard.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Chauffeur</th>
                  <th className="text-right">Aujourd’hui</th>
                  <th className="text-right">Retards</th>
                  <th className="text-right">À encaisser</th>
                  {canRecord && <th>Montant reçu</th>}
                  {canRecord && <th>Mode</th>}
                  {canRecord && <th className="text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const id = row.assignment.id
                  const due = row.today + row.overdue
                  const done = collected[id]
                  const doneTotal = done?.reduce((total, payment) => total + payment.amount, 0) ?? 0
                  return (
                    <tr key={id}>
                      <td>
                        <p className="text-xs font-semibold text-dark dark:text-white">{driverName(row.driver)}</p>
                        <p className="text-[11px] text-body dark:text-body-dark">
                          {row.vehicle?.plate ?? '—'} · {row.assignment.number}
                        </p>
                      </td>
                      <td className="text-right text-xs">{formatMoney(row.today, currency)}</td>
                      <td className="text-right text-xs">
                        {row.overdue > 0 ? (
                          <span className="font-semibold text-danger">
                            {formatMoney(row.overdue, currency)}
                            <span className="block text-[11px] font-normal">{row.overdueCount} échéance(s)</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="text-right text-xs font-bold">{formatMoney(due, currency)}</td>
                      {canRecord && (
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={row.totalOpen || undefined}
                            className="input-root w-32 py-1.5 text-xs"
                            value={amounts[id] ?? (due > 0 ? String(due) : '')}
                            onChange={(event) =>
                              setAmounts((current) => ({ ...current, [id]: event.target.value }))
                            }
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') collect(row)
                            }}
                            disabled={row.totalOpen <= 0}
                            aria-label={`Montant reçu de ${driverName(row.driver)}`}
                          />
                        </td>
                      )}
                      {canRecord && (
                        <td>
                          <select
                            className="input-root w-36 py-1.5 text-xs"
                            value={methods[id] ?? defaultMethod}
                            onChange={(event) =>
                              setMethods((current) => ({ ...current, [id]: event.target.value as PaymentMethod }))
                            }
                          >
                            <option value="cash">Espèces</option>
                            <option value="mobile">Mobile Money</option>
                            <option value="transfer">Virement</option>
                            <option value="other">Autre</option>
                          </select>
                        </td>
                      )}
                      {canRecord && (
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            {done && (
                              <>
                                <span className="whitespace-nowrap text-[11px] font-semibold text-success">
                                  {formatMoney(doneTotal, currency)} reçu
                                </span>
                                <button
                                  type="button"
                                  className="btn-icon"
                                  title="Imprimer le reçu"
                                  onClick={() => openReceipt(done, db)}
                                >
                                  <FiPrinter className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className="btn-primary-root px-3 py-1.5 text-xs"
                              onClick={() => collect(row)}
                              disabled={row.totalOpen <= 0}
                            >
                              <FiCheck className="h-3.5 w-3.5" />
                              Encaisser
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
