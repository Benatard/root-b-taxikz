import { useMemo, useState } from 'react'
import {
  FiAlertTriangle,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiDownload,
  FiEye,
  FiSearch,
  FiUsers,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { downloadCsv } from '../../../lib/csv'
import {
  driverName,
  dueRemaining,
  getDriverAssignment,
  getDriverDebt,
  getDriverDues,
  getVehicle,
  resolveDueStatus,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import type { Driver } from '../../../types'
import PaymentFormModal from '../../payments/components/PaymentFormModal'
import DriverDebtsModal from '../components/DriverDebtsModal'

interface DebtRow {
  driver: Driver
  debt: number
  overdueCount: number
  partialCount: number
  openCount: number
  lastDue: string
}

export default function DebtsPage() {
  const { db, currentUser } = useData()
  const { notify } = useToast()
  const canRecord = currentUser ? can(currentUser.role, 'payments.record') : false
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [detailDriverId, setDetailDriverId] = useState<string | null>(null)
  const [collectAssignmentId, setCollectAssignmentId] = useState<string | null>(null)
  const [paymentOpen, setPaymentOpen] = useState(false)

  const currency = db.company.currency

  const rows = useMemo<DebtRow[]>(() => {
    return db.drivers
      .map((driver) => {
        const dues = getDriverDues(db, driver.id)
        const openDues = dues.filter((due) => dueRemaining(due) > 0)
        const overdue = openDues.filter((due) => resolveDueStatus(due) === 'overdue')
        const partial = openDues.filter((due) => resolveDueStatus(due) === 'partial')
        return {
          driver,
          debt: getDriverDebt(db, driver.id),
          overdueCount: overdue.length,
          partialCount: partial.length,
          openCount: openDues.length,
          lastDue: openDues[0]?.dueDate ?? '',
        }
      })
      .filter((row) => row.debt > 0 || row.overdueCount > 0 || row.partialCount > 0)
      .sort((a, b) => b.debt - a.debt)
  }, [db])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return rows.filter((row) => {
      const assignment = getDriverAssignment(db, row.driver.id)
      const vehicle = assignment ? getVehicle(db, assignment.vehicleId) : undefined
      const haystack = [
        driverName(row.driver),
        row.driver.code,
        row.driver.phone,
        vehicle ? vehicleLabel(vehicle) : '',
      ]
        .join(' ')
        .toLowerCase()
      if (term && !haystack.includes(term)) return false
      if (statusFilter === 'overdue' && row.overdueCount === 0) return false
      if (statusFilter === 'partial' && row.partialCount === 0) return false
      return true
    })
  }, [db, rows, search, statusFilter])

  const stats = useMemo(() => {
    const totalDebt = rows.reduce((total, row) => total + row.debt, 0)
    const overdueCount = rows.reduce((total, row) => total + row.overdueCount, 0)
    const partialCount = rows.reduce((total, row) => total + row.partialCount, 0)
    return { totalDebt, overdueCount, partialCount, debtors: rows.length }
  }, [rows])

  const openCollect = (driverId: string) => {
    const assignment = getDriverAssignment(db, driverId)
    if (!assignment) {
      notify('Ce chauffeur n’a pas d’affectation active.', 'warning')
      return
    }
    setCollectAssignmentId(assignment.id)
    setDetailDriverId(null)
    setPaymentOpen(true)
  }

  const exportCsv = () => {
    if (filtered.length === 0) return notify('Aucune dette à exporter.', 'warning')
    downloadCsv(
      `dettes-${todayISO()}.csv`,
      filtered.map((row) => ({
        Chauffeur: driverName(row.driver),
        Téléphone: row.driver.phone,
        Dette: row.debt,
        'Échéances en retard': row.overdueCount,
        'Paiements partiels': row.partialCount,
        'Dernière échéance': row.lastDue,
      })),
    )
    notify('Export CSV généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Finances"
        title="Dettes & impayés"
        subtitle="Échéances arrivées à terme, paiements partiels et recouvrement par chauffeur."
        actions={
          <button type="button" onClick={exportCsv} className="btn-ghost-root">
            <FiDownload className="h-4 w-4" />
            Exporter
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Dette totale" value={formatMoney(stats.totalDebt, currency)} icon={FiDollarSign} hint="Échéances échues impayées" tone="danger" />
        <StatCard label="Échéances en retard" value={formatNumber(stats.overdueCount)} icon={FiAlertTriangle} hint="Toutes affectations" tone="warning" />
        <StatCard label="Paiements partiels" value={formatNumber(stats.partialCount)} icon={FiClock} hint="À compléter" tone="neutral" />
        <StatCard label="Chauffeurs débiteurs" value={formatNumber(stats.debtors)} icon={FiUsers} hint="Dossiers à suivre" tone="primary" />
      </div>

      <div className="card-root">
        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#2C303B] lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un chauffeur, un téléphone ou un véhicule..."
              className="input-root pl-9"
            />
          </div>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="input-root lg:w-56">
            <option value="all">Tous les dossiers</option>
            <option value="overdue">Avec échéances en retard</option>
            <option value="partial">Avec paiements partiels</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucune dette enregistrée"
            description="Les échéances impayées apparaîtront ici dès qu’une dette sera constatée."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Chauffeur</th>
                  <th>Véhicule</th>
                  <th className="text-right">En retard</th>
                  <th className="text-right">Partiels</th>
                  <th className="text-right">Dette</th>
                  <th>Dernière échéance</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const assignment = getDriverAssignment(db, row.driver.id)
                  const vehicle = assignment ? getVehicle(db, assignment.vehicleId) : undefined
                  return (
                    <tr key={row.driver.id}>
                      <td>
                        <p className="text-xs font-semibold text-dark dark:text-white">{driverName(row.driver)}</p>
                        <p className="text-[11px] text-body dark:text-body-dark">
                          {row.driver.code} · {row.driver.phone}
                        </p>
                      </td>
                      <td className="text-xs text-body dark:text-body-dark">
                        {vehicle ? vehicleLabel(vehicle) : '—'}
                      </td>
                      <td className="text-right text-xs font-semibold">
                        {row.overdueCount > 0 ? (
                          <span className="text-danger">{row.overdueCount}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="text-right text-xs font-semibold">
                        {row.partialCount > 0 ? (
                          <span className="text-warning">{row.partialCount}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="text-right text-xs font-bold text-danger">
                        {formatMoney(row.debt, currency)}
                      </td>
                      <td className="whitespace-nowrap text-xs text-body dark:text-body-dark">
                        {row.lastDue ? formatDate(row.lastDue) : '—'}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailDriverId(row.driver.id)}
                            className="btn-icon"
                            title="Voir les échéances"
                          >
                            <FiEye className="h-3.5 w-3.5" />
                          </button>
                          {canRecord && (
                            <button
                              type="button"
                              onClick={() => openCollect(row.driver.id)}
                              className="btn-icon hover:border-primary hover:text-primary"
                              title="Encaisser"
                            >
                              <FiCreditCard className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DriverDebtsModal
        open={Boolean(detailDriverId)}
        onClose={() => setDetailDriverId(null)}
        driverId={detailDriverId}
        onCollect={canRecord ? openCollect : undefined}
      />

      {canRecord && (
        <PaymentFormModal
          open={paymentOpen}
          onClose={() => setPaymentOpen(false)}
          initialAssignmentId={collectAssignmentId ?? undefined}
        />
      )}
    </div>
  )
}
