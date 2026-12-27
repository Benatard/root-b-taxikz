import { useMemo, useState } from 'react'
import {
  FiCalendar,
  FiCheckCircle,
  FiEdit,
  FiEye,
  FiPlay,
  FiPlus,
  FiSearch,
  FiStopCircle,
  FiTruck,
  FiUserCheck,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { Badge } from '../../../components/ui/StatusBadge'
import {
  driverName,
  frequencyLabels,
  getDriver,
  getVehicle,
  vehicleLabel,
} from '../../../lib/domain'
import { addDaysISO, formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import type { Assignment } from '../../../types'
import AssignmentDetailModal from '../components/AssignmentDetailModal'
import AssignmentFormModal from '../components/AssignmentFormModal'
import EndAssignmentModal from '../components/EndAssignmentModal'

const statusLabels: Record<Assignment['status'], string> = {
  active: 'Active',
  ended: 'Terminée',
  cancelled: 'Annulée',
}

export default function AssignmentsPage() {
  const { db, generateDues, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'assignments.manage') : false
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [endOpen, setEndOpen] = useState(false)
  const [selected, setSelected] = useState<Assignment | null>(null)
  const [editing, setEditing] = useState<Assignment | null>(null)

  const currency = db.company.currency

  const stats = useMemo(
    () => ({
      active: db.assignments.filter((assignment) => assignment.status === 'active').length,
      ended: db.assignments.filter((assignment) => assignment.status === 'ended').length,
      drivers: db.drivers.filter((driver) => driver.status === 'active').length,
      vehicles: db.vehicles.filter((vehicle) => vehicle.status === 'in_service').length,
    }),
    [db],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.assignments
      .filter((assignment) => {
        const driver = getDriver(db, assignment.driverId)
        const vehicle = getVehicle(db, assignment.vehicleId)
        const haystack = [
          assignment.number,
          driverName(driver),
          vehicleLabel(vehicle),
          driver?.code ?? '',
          vehicle?.plate ?? '',
        ]
          .join(' ')
          .toLowerCase()
        if (term && !haystack.includes(term)) return false
        if (statusFilter !== 'all' && assignment.status !== statusFilter) return false
        return true
      })
      .sort((a, b) => {
        if (a.status === 'active' && b.status !== 'active') return -1
        if (a.status !== 'active' && b.status === 'active') return 1
        return b.startDate.localeCompare(a.startDate)
      })
  }, [db, search, statusFilter])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (assignment: Assignment) => {
    setEditing(assignment)
    setDetailOpen(false)
    setFormOpen(true)
  }

  const openDetail = (assignment: Assignment) => {
    setSelected(assignment)
    setDetailOpen(true)
  }

  const openEnd = (assignment: Assignment) => {
    setSelected(assignment)
    setDetailOpen(false)
    setEndOpen(true)
  }

  const runGenerate = (assignment: Assignment) => {
    const target = assignment.endDate && assignment.endDate < addDaysISO(todayISO(), 30)
      ? assignment.endDate
      : addDaysISO(todayISO(), 30)
    try {
      const added = generateDues(assignment.id, target)
      notify(
        added > 0
          ? `${added} échéance(s) générée(s) jusqu’au ${formatDate(target)}.`
          : `Les échéances sont déjà à jour jusqu’au ${formatDate(target)}.`,
      )
      setDetailOpen(false)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Génération impossible.', 'error')
    }
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Exploitation"
        title="Affectations"
        subtitle="Attribution des véhicules, conditions de versement et historique des contrats."
        actions={
          canManage ? (
            <button type="button" onClick={openCreate} className="btn-primary-root">
              <FiPlus className="h-4 w-4" />
              Nouvelle affectation
            </button>
          ) : undefined
        }
      />

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Affectations actives" value={formatNumber(stats.active)} icon={FiCalendar} hint="Contrats en cours" tone="primary" />
        <StatCard label="Chauffeurs actifs" value={formatNumber(stats.drivers)} icon={FiUserCheck} hint="Disponibles ou affectés" tone="success" />
        <StatCard label="Véhicules en service" value={formatNumber(stats.vehicles)} icon={FiTruck} hint="Affectés actuellement" />
        <StatCard label="Contrats terminés" value={formatNumber(stats.ended)} icon={FiCheckCircle} hint="Historique conservé" tone="neutral" />
      </div>

      <div className="card-root">
        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#353E4D] lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par numéro, chauffeur ou véhicule..."
              className="input-root pl-9"
            />
          </div>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="input-root lg:w-52">
            <option value="all">Tous les contrats</option>
            <option value="active">Actives</option>
            <option value="ended">Terminées</option>
            <option value="cancelled">Annulées</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucune affectation trouvée"
            description="Modifiez les filtres ou créez une nouvelle affectation."
            action={
              canManage ? (
                <button type="button" onClick={openCreate} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Nouvelle affectation
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Contrat</th>
                  <th>Chauffeur</th>
                  <th>Véhicule</th>
                  <th>Période</th>
                  <th className="text-right">Montant</th>
                  <th>Fréquence</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((assignment) => {
                  const driver = getDriver(db, assignment.driverId)
                  const vehicle = getVehicle(db, assignment.vehicleId)
                  return (
                    <tr key={assignment.id}>
                      <td className="whitespace-nowrap font-mono text-xs font-medium text-primary dark:text-primary-light">{assignment.number}</td>
                      <td>
                        <p className="text-xs font-semibold text-dark dark:text-white">{driverName(driver)}</p>
                        <p className="text-[11px] text-body dark:text-body-dark">{driver?.phone ?? '—'}</p>
                      </td>
                      <td className="text-xs text-body dark:text-body-dark">{vehicleLabel(vehicle)}</td>
                      <td className="whitespace-nowrap text-xs">
                        {formatDate(assignment.startDate)}
                        <p className="text-[11px] text-body dark:text-body-dark">au {formatDate(assignment.endDate)}</p>
                      </td>
                      <td className="text-right text-xs font-semibold">{formatMoney(assignment.expectedAmount, currency)}</td>
                      <td className="text-xs">
                        {frequencyLabels[assignment.frequency]}
                        <p className="text-[11px] text-body dark:text-body-dark">Limite {assignment.dueTime}</p>
                      </td>
                      <td>
                        <Badge
                          tone={
                            assignment.status === 'active'
                              ? 'success'
                              : assignment.status === 'ended'
                                ? 'neutral'
                                : 'danger'
                          }
                        >
                          {statusLabels[assignment.status]}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => openDetail(assignment)} className="btn-icon" title="Voir le contrat">
                            <FiEye className="h-3.5 w-3.5" />
                          </button>
                          {canManage && assignment.status === 'active' && (
                            <>
                              <button type="button" onClick={() => openEdit(assignment)} className="btn-icon" title="Modifier">
                                <FiEdit className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => runGenerate(assignment)}
                                className="btn-icon hover:border-primary hover:text-primary"
                                title="Générer les échéances"
                              >
                                <FiPlay className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEnd(assignment)}
                                className="btn-icon hover:border-danger hover:text-danger"
                                title="Terminer"
                              >
                                <FiStopCircle className="h-3.5 w-3.5" />
                              </button>
                            </>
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

      {canManage && (
        <AssignmentFormModal open={formOpen} onClose={() => setFormOpen(false)} assignment={editing} />
      )}
      <AssignmentDetailModal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        assignment={selected}
        onEdit={canManage ? openEdit : undefined}
        onEnd={canManage ? openEnd : undefined}
        onGenerate={canManage ? runGenerate : undefined}
      />
      {canManage && (
        <EndAssignmentModal open={endOpen} onClose={() => setEndOpen(false)} assignment={selected} />
      )}
    </div>
  )
}
