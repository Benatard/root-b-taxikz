import { useMemo, useState } from 'react'
import {
  FiActivity,
  FiCheckCircle,
  FiDownload,
  FiEdit,
  FiEye,
  FiPlus,
  FiSearch,
  FiTool,
  FiTrash2,
  FiTruck,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { VehicleBadge } from '../../../components/ui/StatusBadge'
import { downloadCsv } from '../../../lib/csv'
import {
  driverName,
  getDriver,
  getVehicleAssignment,
  getVehicleDebt,
  shortDriverName,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import type { Vehicle } from '../../../types'
import VehicleDetailModal from '../components/VehicleDetailModal'
import VehicleFormModal from '../components/VehicleFormModal'

export default function VehiclesPage() {
  const { db, updateDb, recordAudit, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'vehicles.manage') : false
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [selected, setSelected] = useState<Vehicle | null>(null)
  const [editing, setEditing] = useState<Vehicle | null>(null)

  const currency = db.company.currency

  const stats = useMemo(
    () => ({
      total: db.vehicles.filter((vehicle) => vehicle.status !== 'sold').length,
      inService: db.vehicles.filter((vehicle) => vehicle.status === 'in_service').length,
      available: db.vehicles.filter((vehicle) => vehicle.status === 'available').length,
      maintenance: db.vehicles.filter((vehicle) => vehicle.status === 'maintenance').length,
    }),
    [db.vehicles],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.vehicles.filter((vehicle) => {
      const haystack = [vehicle.code, vehicle.brand, vehicle.model, vehicle.plate, vehicle.color, vehicle.type]
        .join(' ')
        .toLowerCase()
      if (term && !haystack.includes(term)) return false
      if (statusFilter !== 'all' && vehicle.status !== statusFilter) return false
      return true
    })
  }, [db.vehicles, search, statusFilter])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (vehicle: Vehicle) => {
    setEditing(vehicle)
    setDetailOpen(false)
    setFormOpen(true)
  }

  const openDetail = (vehicle: Vehicle) => {
    setSelected(vehicle)
    setDetailOpen(true)
  }

  const remove = (vehicle: Vehicle) => {
    const hasRelations =
      db.assignments.some((assignment) => assignment.vehicleId === vehicle.id) ||
      db.expenses.some((expense) => expense.vehicleId === vehicle.id) ||
      db.payments.some((payment) => payment.vehicleId === vehicle.id) ||
      db.documents.some((document) => document.vehicleId === vehicle.id) ||
      db.mileageLogs.some((log) => log.vehicleId === vehicle.id) ||
      db.maintenance.some((task) => task.vehicleId === vehicle.id) ||
      db.breakdowns.some((breakdown) => breakdown.vehicleId === vehicle.id) ||
      db.gpsPositions.some((position) => position.vehicleId === vehicle.id)

    if (hasRelations) {
      notify(
        'Ce véhicule possède un historique. Passez son statut à « Vendu » ou « Immobilisé » au lieu de le supprimer.',
        'warning',
      )
      return
    }
    if (!window.confirm(`Supprimer définitivement ${vehicle.brand} ${vehicle.model} (${vehicle.plate}) ?`)) return

    updateDb((draft) => {
      draft.vehicles = draft.vehicles.filter((item) => item.id !== vehicle.id)
    })
    recordAudit(
      'Suppression véhicule',
      'Véhicule',
      vehicle.id,
      `${vehicle.plate} · ${vehicle.brand} ${vehicle.model}`,
      '',
      'Suppression sans historique',
    )
    notify('Le véhicule a été supprimé.')
  }

  const exportCsv = () => {
    if (filtered.length === 0) return notify('Aucun véhicule à exporter.', 'warning')
    downloadCsv(
      `vehicules-${todayISO()}.csv`,
      filtered.map((vehicle) => {
        const assignment = getVehicleAssignment(db, vehicle.id)
        const driver = assignment ? getDriver(db, assignment.driverId) : undefined
        return {
          Code: vehicle.code,
          Marque: vehicle.brand,
          Modèle: vehicle.model,
          Immatriculation: vehicle.plate,
          Kilométrage: vehicle.mileage,
          Statut: vehicle.status,
          Chauffeur: driverName(driver),
          Dette: getVehicleDebt(db, vehicle.id),
        }
      }),
    )
    notify('Export CSV généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Parc automobile"
        title="Véhicules"
        subtitle="Parc, immatriculations, affectations, kilométrage et état de chaque véhicule."
        actions={
          <>
            <button type="button" onClick={exportCsv} className="btn-ghost-root">
              <FiDownload className="h-4 w-4" />
              Exporter
            </button>
            {canManage && (
              <button type="button" onClick={openCreate} className="btn-primary-root">
                <FiPlus className="h-4 w-4" />
                Nouveau véhicule
              </button>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Parc actif" value={formatNumber(stats.total)} icon={FiTruck} hint="Hors véhicules vendus" />
        <StatCard label="En service" value={formatNumber(stats.inService)} icon={FiActivity} hint="Affectés à un chauffeur" tone="primary" />
        <StatCard label="Disponibles" value={formatNumber(stats.available)} icon={FiCheckCircle} hint="Prêts à être affectés" tone="success" />
        <StatCard label="En maintenance" value={formatNumber(stats.maintenance)} icon={FiTool} hint="Immobilisés à l'atelier" tone="warning" />
      </div>

      <div className="card-root">
        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#2C303B] lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par marque, modèle, plaque ou code..."
              className="input-root pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="input-root lg:w-52"
          >
            <option value="all">Tous les statuts</option>
            <option value="available">Disponibles</option>
            <option value="in_service">En service</option>
            <option value="maintenance">En maintenance</option>
            <option value="immobilized">Immobilisés</option>
            <option value="sold">Vendus</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucun véhicule trouvé"
            description="Modifiez les filtres ou ajoutez un véhicule au parc."
            action={
              canManage ? (
                <button type="button" onClick={openCreate} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Nouveau véhicule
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
                  <th>Immatriculation</th>
                  <th>Chauffeur affecté</th>
                  <th className="text-right">Kilométrage</th>
                  <th className="text-right">Dette</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((vehicle) => {
                  const assignment = getVehicleAssignment(db, vehicle.id)
                  const driver = assignment ? getDriver(db, assignment.driverId) : undefined
                  const debt = getVehicleDebt(db, vehicle.id)
                  return (
                    <tr key={vehicle.id}>
                      <td>
                        <p className="font-semibold text-dark dark:text-white">
                          {vehicle.brand} {vehicle.model}
                        </p>
                        <p className="text-[11px] text-body dark:text-body-dark">
                          {vehicle.code} · {vehicle.year} · {vehicle.type}
                        </p>
                      </td>
                      <td className="text-xs font-semibold">{vehicle.plate}</td>
                      <td className="text-xs text-body dark:text-body-dark">
                        {driver ? shortDriverName(driver) : '—'}
                        {assignment && (
                          <p className="text-[11px]">Depuis le {formatDate(assignment.startDate)}</p>
                        )}
                      </td>
                      <td className="text-right text-xs">{formatNumber(vehicle.mileage)} km</td>
                      <td className="text-right text-xs font-semibold text-danger">
                        {debt > 0 ? formatMoney(debt, currency) : '—'}
                      </td>
                      <td>
                        <VehicleBadge status={vehicle.status} />
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => openDetail(vehicle)} className="btn-icon" title="Voir la fiche">
                            <FiEye className="h-3.5 w-3.5" />
                          </button>
                          {canManage && (
                            <>
                              <button type="button" onClick={() => openEdit(vehicle)} className="btn-icon" title="Modifier">
                                <FiEdit className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => remove(vehicle)}
                                className="btn-icon hover:border-danger hover:text-danger"
                                title="Supprimer"
                              >
                                <FiTrash2 className="h-3.5 w-3.5" />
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
        <VehicleFormModal open={formOpen} onClose={() => setFormOpen(false)} vehicle={editing} />
      )}
      <VehicleDetailModal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        vehicle={selected}
        onEdit={canManage ? openEdit : undefined}
      />
    </div>
  )
}
