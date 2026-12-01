import { useMemo, useState } from 'react'
import {
  FiActivity,
  FiCheckCircle,
  FiClock,
  FiPlus,
  FiSearch,
  FiTool,
  FiTrendingUp,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import Tabs from '../../../components/ui/Tabs'
import { MaintenanceBadge } from '../../../components/ui/StatusBadge'
import {
  driverName,
  getDriver,
  getMaintenanceStatus,
  getVehicle,
  maintenanceStatusLabels,
  maintenanceTypeLabels,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatNumber } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import MaintenanceFormModal from '../components/MaintenanceFormModal'
import MileageFormModal from '../components/MileageFormModal'

export default function MileagePage() {
  const { db, completeMaintenance, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'mileage.manage') : false
  const [tab, setTab] = useState('logs')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [mileageOpen, setMileageOpen] = useState(false)
  const [maintenanceOpen, setMaintenanceOpen] = useState(false)

  const maintenance = useMemo(
    () =>
      db.maintenance
        .map((task) => {
          const vehicle = getVehicle(db, task.vehicleId)
          return {
            task,
            vehicle,
            status: getMaintenanceStatus(task, vehicle?.mileage ?? 0),
          }
        })
        .sort((a, b) => b.task.dueDate.localeCompare(a.task.dueDate)),
    [db],
  )

  const stats = useMemo(() => {
    const overdue = maintenance.filter((item) => item.status === 'overdue').length
    const planned = maintenance.filter((item) => item.status === 'planned').length
    return {
      logs: db.mileageLogs.length,
      vehicles: db.vehicles.filter((vehicle) => vehicle.status !== 'sold').length,
      overdue,
      planned,
    }
  }, [db, maintenance])

  const logs = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.mileageLogs
      .filter((log) => {
        const vehicle = getVehicle(db, log.vehicleId)
        const driver = getDriver(db, log.driverId)
        const haystack = [vehicleLabel(vehicle), driverName(driver), log.note]
          .join(' ')
          .toLowerCase()
        return !term || haystack.includes(term)
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [db, search])

  const filteredMaintenance = useMemo(() => {
    const term = search.trim().toLowerCase()
    return maintenance.filter(({ task, vehicle, status }) => {
      const haystack = [task.title, maintenanceTypeLabels[task.type], vehicleLabel(vehicle)]
        .join(' ')
        .toLowerCase()
      if (term && !haystack.includes(term)) return false
      if (statusFilter !== 'all' && status !== statusFilter) return false
      return true
    })
  }, [maintenance, search, statusFilter])

  const complete = (taskId: string) => {
    if (!window.confirm('Marquer cet entretien comme effectué ?')) return
    try {
      completeMaintenance(taskId)
      notify('L’entretien a été marqué comme effectué.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Action impossible.', 'error')
    }
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Atelier"
        title="Kilométrage & entretien"
        subtitle="Relevés kilométriques, vidanges, pneus et contrôles techniques."
        actions={
          canManage ? (
            <>
              <button type="button" onClick={() => setMileageOpen(true)} className="btn-ghost-root">
                <FiActivity className="h-4 w-4" />
                Nouveau relevé
              </button>
              <button type="button" onClick={() => setMaintenanceOpen(true)} className="btn-primary-root">
                <FiPlus className="h-4 w-4" />
                Programmer un entretien
              </button>
            </>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Relevés enregistrés" value={formatNumber(stats.logs)} icon={FiActivity} hint="Historique kilométrique" tone="primary" />
        <StatCard label="Véhicules suivis" value={formatNumber(stats.vehicles)} icon={FiTrendingUp} hint="Parc hors véhicules vendus" />
        <StatCard label="Entretiens en retard" value={formatNumber(stats.overdue)} icon={FiTool} hint="À traiter immédiatement" tone="danger" />
        <StatCard label="Entretiens planifiés" value={formatNumber(stats.planned)} icon={FiClock} hint="À venir" tone="warning" />
      </div>

      <div className="card-root">
        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#2C303B] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1">
            <Tabs
              value={tab}
              onChange={(key) => {
                setTab(key)
                setStatusFilter('all')
              }}
              items={[
                { key: 'logs', label: 'Relevés', count: db.mileageLogs.length },
                { key: 'maintenance', label: 'Entretiens', count: db.maintenance.length },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#2C303B] lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tab === 'logs' ? 'Rechercher un relevé, un véhicule...' : 'Rechercher un entretien...'}
              className="input-root pl-9"
            />
          </div>
          {tab === 'maintenance' && (
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="input-root lg:w-56">
              <option value="all">Tous les statuts</option>
              {(Object.keys(maintenanceStatusLabels) as Array<keyof typeof maintenanceStatusLabels>).map((key) => (
                <option key={key} value={key}>
                  {maintenanceStatusLabels[key]}
                </option>
              ))}
            </select>
          )}
        </div>

        {tab === 'logs' ? (
          logs.length === 0 ? (
            <EmptyState
              title="Aucun relevé kilométrique"
              description="Les kilométrages enregistrés apparaîtront ici."
              action={
                canManage ? (
                  <button type="button" onClick={() => setMileageOpen(true)} className="btn-primary-root">
                    <FiActivity className="h-4 w-4" />
                    Nouveau relevé
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="table-root">
                <thead>
                  <tr>
                    <th>Véhicule</th>
                    <th>Chauffeur</th>
                    <th>Date</th>
                    <th className="text-right">Kilométrage</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => {
                    const vehicle = getVehicle(db, log.vehicleId)
                    const driver = getDriver(db, log.driverId)
                    return (
                      <tr key={log.id}>
                        <td className="text-xs font-semibold text-dark dark:text-white">{vehicleLabel(vehicle)}</td>
                        <td className="text-xs text-body dark:text-body-dark">{driverName(driver)}</td>
                        <td className="whitespace-nowrap text-xs">{formatDate(log.date)}</td>
                        <td className="text-right text-xs font-bold">{formatNumber(log.mileage)} km</td>
                        <td className="text-xs text-body dark:text-body-dark">{log.note || '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredMaintenance.length === 0 ? (
          <EmptyState
            title="Aucun entretien trouvé"
            description="Ajustez les filtres ou programmez un entretien."
            action={
              canManage ? (
                <button type="button" onClick={() => setMaintenanceOpen(true)} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Programmer un entretien
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Véhicule</th>
                  <th>Entretien</th>
                  <th>Type</th>
                  <th className="text-right">Kilométrage cible</th>
                  <th>Date cible</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMaintenance.map(({ task, vehicle, status }) => (
                  <tr key={task.id}>
                    <td className="text-xs font-semibold text-dark dark:text-white">{vehicleLabel(vehicle)}</td>
                    <td className="text-xs">{task.title}</td>
                    <td className="text-xs text-body dark:text-body-dark">{maintenanceTypeLabels[task.type]}</td>
                    <td className="text-right text-xs">{task.dueMileage ? `${formatNumber(task.dueMileage)} km` : '—'}</td>
                    <td className="whitespace-nowrap text-xs">{task.dueDate ? formatDate(task.dueDate) : '—'}</td>
                    <td>
                      <MaintenanceBadge status={status} />
                    </td>
                    <td>
                      <div className="flex justify-end">
                        {canManage && status !== 'done' ? (
                          <button
                            type="button"
                            onClick={() => complete(task.id)}
                            className="btn-icon hover:border-success hover:text-success"
                            title="Marquer comme effectué"
                          >
                            <FiCheckCircle className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span className="text-xs text-body dark:text-body-dark">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canManage && <MileageFormModal open={mileageOpen} onClose={() => setMileageOpen(false)} />}
      {canManage && (
        <MaintenanceFormModal open={maintenanceOpen} onClose={() => setMaintenanceOpen(false)} />
      )}
    </div>
  )
}
