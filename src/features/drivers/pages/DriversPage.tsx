import { useMemo, useState } from 'react'
import {
  FiAlertTriangle,
  FiDownload,
  FiEdit,
  FiEye,
  FiPlus,
  FiSearch,
  FiUserCheck,
  FiUserX,
  FiUsers,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { DriverBadge } from '../../../components/ui/StatusBadge'
import { downloadCsv } from '../../../lib/csv'
import {
  driverName,
  getDriverAssignment,
  getDriverDebt,
  getVehicle,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import type { Driver, DriverStatus } from '../../../types'
import DriverDetailModal from '../components/DriverDetailModal'
import DriverFormModal from '../components/DriverFormModal'

export default function DriversPage() {
  const { db, updateDb, recordAudit, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'drivers.manage') : false
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [selected, setSelected] = useState<Driver | null>(null)
  const [editing, setEditing] = useState<Driver | null>(null)

  const currency = db.company.currency

  const stats = useMemo(() => {
    const totalDebt = db.drivers.reduce(
      (total, driver) => total + getDriverDebt(db, driver.id),
      0,
    )
    return {
      total: db.drivers.length,
      active: db.drivers.filter((driver) => driver.status === 'active').length,
      suspended: db.drivers.filter((driver) => driver.status === 'suspended').length,
      totalDebt,
    }
  }, [db])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.drivers.filter((driver) => {
      const haystack = [
        driver.code,
        driver.firstName,
        driver.middleName,
        driver.lastName,
        driver.phone,
        driver.licenseNumber,
      ]
        .join(' ')
        .toLowerCase()
      if (term && !haystack.includes(term)) return false
      if (statusFilter !== 'all' && driver.status !== statusFilter) return false
      return true
    })
  }, [db.drivers, search, statusFilter])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (driver: Driver) => {
    setEditing(driver)
    setDetailOpen(false)
    setFormOpen(true)
  }

  const openDetail = (driver: Driver) => {
    setSelected(driver)
    setDetailOpen(true)
  }

  const toggleStatus = (driver: Driver) => {
    const nextStatus: DriverStatus = driver.status === 'active' ? 'inactive' : 'active'
    const label = nextStatus === 'active' ? 'réactiver' : 'désactiver'
    if (!window.confirm(`Voulez-vous ${label} ${driverName(driver)} ?`)) return
    updateDb((draft) => {
      const target = draft.drivers.find((item) => item.id === driver.id)
      if (target) target.status = nextStatus
    })
    recordAudit(
      nextStatus === 'active' ? 'Réactivation chauffeur' : 'Désactivation chauffeur',
      'Chauffeur',
      driver.id,
      driver.status,
      nextStatus,
      'Changement de statut depuis la liste',
    )
    notify(`${driverName(driver)} est désormais ${nextStatus === 'active' ? 'actif' : 'inactif'}.`)
  }

  const exportCsv = () => {
    if (filtered.length === 0) return notify('Aucun chauffeur à exporter.', 'warning')
    downloadCsv(
      `chauffeurs-${todayISO()}.csv`,
      filtered.map((driver) => ({
        Code: driver.code,
        Nom: driverName(driver),
        Téléphone: driver.phone,
        Permis: driver.licenseNumber,
        'Permis expire': driver.licenseExpiresAt,
        Statut: driver.status,
        Dette: getDriverDebt(db, driver.id),
      })),
    )
    notify('Export CSV généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Exploitation"
        title="Chauffeurs"
        subtitle="Fiches uniques, permis, affectations et suivi des dettes de chaque chauffeur."
        actions={
          <>
            <button type="button" onClick={exportCsv} className="btn-ghost-root">
              <FiDownload className="h-4 w-4" />
              Exporter
            </button>
            {canManage && (
              <button type="button" onClick={openCreate} className="btn-primary-root">
                <FiPlus className="h-4 w-4" />
                Nouveau chauffeur
              </button>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Chauffeurs"
          value={formatNumber(stats.total)}
          icon={FiUsers}
          hint="Fiches enregistrées"
        />
        <StatCard
          label="Actifs"
          value={formatNumber(stats.active)}
          icon={FiUserCheck}
          hint="Disponibles pour une affectation"
          tone="success"
        />
        <StatCard
          label="Suspendus"
          value={formatNumber(stats.suspended)}
          icon={FiUserX}
          hint="Ne peuvent pas être affectés"
          tone="warning"
        />
        <StatCard
          label="Dettes cumulées"
          value={formatMoney(stats.totalDebt, currency)}
          icon={FiAlertTriangle}
          hint="Échéances arrivées à terme"
          tone="danger"
        />
      </div>

      <div className="card-root">
        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#2C303B] lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par nom, code, téléphone ou permis..."
              className="input-root pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="input-root lg:w-52"
          >
            <option value="all">Tous les statuts</option>
            <option value="active">Actifs</option>
            <option value="suspended">Suspendus</option>
            <option value="leave">En congé</option>
            <option value="inactive">Inactifs</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucun chauffeur trouvé"
            description="Modifiez les filtres ou créez un nouveau chauffeur."
            action={
              canManage ? (
                <button type="button" onClick={openCreate} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Nouveau chauffeur
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Chauffeur</th>
                  <th>Téléphone</th>
                  <th>Permis</th>
                  <th>Véhicule affecté</th>
                  <th className="text-right">Dette</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((driver) => {
                  const assignment = getDriverAssignment(db, driver.id)
                  const vehicle = assignment ? getVehicle(db, assignment.vehicleId) : undefined
                  const debt = getDriverDebt(db, driver.id)
                  return (
                    <tr key={driver.id}>
                      <td>
                        <p className="font-semibold text-dark dark:text-white">{driverName(driver)}</p>
                        <p className="text-[11px] text-body dark:text-body-dark">
                          {driver.code} · engagé le {formatDate(driver.hiredAt)}
                        </p>
                      </td>
                      <td className="text-xs">{driver.phone}</td>
                      <td className="text-xs">
                        {driver.licenseNumber}
                        <p className="text-[11px] text-body dark:text-body-dark">
                          Exp. {driver.licenseExpiresAt ? formatDate(driver.licenseExpiresAt) : '—'}
                        </p>
                      </td>
                      <td className="text-xs text-body dark:text-body-dark">
                        {vehicle ? vehicleLabel(vehicle) : '—'}
                      </td>
                      <td className="text-right text-xs font-semibold text-danger">
                        {debt > 0 ? formatMoney(debt, currency) : '—'}
                      </td>
                      <td>
                        <DriverBadge status={driver.status} />
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetail(driver)}
                            className="btn-icon"
                            title="Voir la fiche"
                          >
                            <FiEye className="h-3.5 w-3.5" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(driver)}
                                className="btn-icon"
                                title="Modifier"
                              >
                                <FiEdit className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleStatus(driver)}
                                className={`btn-icon ${
                                  driver.status === 'active'
                                    ? 'hover:border-danger hover:text-danger'
                                    : 'hover:border-success hover:text-success'
                                }`}
                                title={driver.status === 'active' ? 'Désactiver' : 'Réactiver'}
                              >
                                {driver.status === 'active' ? (
                                  <FiUserX className="h-3.5 w-3.5" />
                                ) : (
                                  <FiUserCheck className="h-3.5 w-3.5" />
                                )}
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
        <DriverFormModal open={formOpen} onClose={() => setFormOpen(false)} driver={editing} />
      )}
      <DriverDetailModal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        driver={selected}
        onEdit={canManage ? openEdit : undefined}
      />
    </div>
  )
}
