import { useMemo, useState } from 'react'
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiDollarSign,
  FiMessageCircle,
  FiPlus,
  FiSearch,
  FiTool,
  FiXCircle,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import Tabs from '../../../components/ui/Tabs'
import { BreakdownBadge, RepairBadge, SeverityBadge } from '../../../components/ui/StatusBadge'
import {
  breakdownStatusLabels,
  driverName,
  getDriver,
  getVehicle,
  localMonthKey,
  repairStatusLabels,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import { buildBreakdownAlertMessage, openWhatsAppShare } from '../../../services/breakdown-alerts'
import type { Breakdown } from '../../../types'
import BreakdownFormModal from '../components/BreakdownFormModal'
import RepairFormModal from '../components/RepairFormModal'

export default function MaintenancePage() {
  const { db, updateDb, recordAudit, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'maintenance.manage') : false
  const canReport = currentUser ? can(currentUser.role, 'breakdown.report') : false
  const [tab, setTab] = useState('breakdowns')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [breakdownOpen, setBreakdownOpen] = useState(false)
  const [repairOpen, setRepairOpen] = useState(false)
  const [repairBreakdownId, setRepairBreakdownId] = useState<string | undefined>(undefined)

  const currency = db.company.currency
  const month = localMonthKey(new Date())

  const stats = useMemo(() => {
    const open = db.breakdowns.filter((breakdown) => !['repaired', 'closed'].includes(breakdown.status))
    const repairing = db.breakdowns.filter((breakdown) => breakdown.status === 'repairing')
    const repairsMonth = db.repairs.filter(
      (repair) => localMonthKey(repair.endDate || repair.startDate) === month,
    )
    return {
      open: open.length,
      repairing: repairing.length,
      repaired: db.breakdowns.filter((breakdown) => breakdown.status === 'repaired').length,
      cost: repairsMonth.reduce((total, repair) => total + (repair.actualCost || repair.estimatedCost), 0),
    }
  }, [db.breakdowns, db.repairs, month])

  const breakdowns = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.breakdowns
      .filter((breakdown) => {
        const vehicle = getVehicle(db, breakdown.vehicleId)
        const driver = getDriver(db, breakdown.driverId)
        const haystack = [breakdown.description, vehicleLabel(vehicle), driverName(driver)]
          .join(' ')
          .toLowerCase()
        if (term && !haystack.includes(term)) return false
        if (statusFilter !== 'all' && breakdown.status !== statusFilter) return false
        return true
      })
      .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt))
  }, [db, search, statusFilter])

  const repairs = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.repairs
      .filter((repair) => {
        const vehicle = getVehicle(db, repair.vehicleId)
        const haystack = [repair.garage, repair.diagnosis, repair.parts, vehicleLabel(vehicle)]
          .join(' ')
          .toLowerCase()
        if (term && !haystack.includes(term)) return false
        if (statusFilter !== 'all' && repair.status !== statusFilter) return false
        return true
      })
      .sort((a, b) => b.startDate.localeCompare(a.startDate))
  }, [db, search, statusFilter])

  const openRepair = (breakdownId?: string) => {
    setRepairBreakdownId(breakdownId)
    setRepairOpen(true)
  }

  const shareBreakdownOnWhatsApp = (breakdown: Breakdown) => {
    const message = buildBreakdownAlertMessage({
      breakdown,
      vehicle: getVehicle(db, breakdown.vehicleId),
      driver: getDriver(db, breakdown.driverId),
      company: db.company,
      reportedBy: db.users.find((user) => user.id === breakdown.userId)?.name,
    })
    openWhatsAppShare(message, db.company.whatsappRecipient)
  }

  const closeBreakdown = (breakdownId: string) => {
    if (!window.confirm('Clôturer cette panne sans réparation enregistrée ?')) return
    const breakdown = db.breakdowns.find((item) => item.id === breakdownId)
    updateDb((draft) => {
      const target = draft.breakdowns.find((item) => item.id === breakdownId)
      if (!target) throw new Error('Panne introuvable.')
      target.status = 'closed'
      const stillOpen = draft.breakdowns.some(
        (item) =>
          item.id !== breakdownId &&
          item.vehicleId === target.vehicleId &&
          !['repaired', 'closed'].includes(item.status),
      )
      if (!stillOpen) {
        const vehicle = draft.vehicles.find((item) => item.id === target.vehicleId)
        if (vehicle && vehicle.status === 'maintenance') vehicle.status = 'available'
      }
    })
    recordAudit(
      'Clôture panne',
      'Panne',
      breakdownId,
      breakdown?.status ?? 'open',
      'closed',
      'Clôture manuelle depuis la maintenance',
    )
    notify('La panne a été clôturée.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Atelier"
        title="Maintenance"
        subtitle="Pannes, diagnostics, réparations et immobilisations du parc."
        actions={
          <>
            {canReport && (
              <button type="button" onClick={() => setBreakdownOpen(true)} className="btn-ghost-root">
                <FiAlertTriangle className="h-4 w-4" />
                Déclarer une panne
              </button>
            )}
            {canManage && (
              <button type="button" onClick={() => openRepair()} className="btn-primary-root">
                <FiPlus className="h-4 w-4" />
                Nouvelle réparation
              </button>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pannes ouvertes" value={formatNumber(stats.open)} icon={FiAlertTriangle} hint="À diagnostiquer ou réparer" tone="danger" />
        <StatCard label="En réparation" value={formatNumber(stats.repairing)} icon={FiTool} hint="Interventions en cours" tone="warning" />
        <StatCard label="Réparées" value={formatNumber(stats.repaired)} icon={FiCheckCircle} hint="À clôturer" tone="success" />
        <StatCard label="Coût du mois" value={formatMoney(stats.cost, currency)} icon={FiDollarSign} hint="Réparations du mois" tone="primary" />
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
                { key: 'breakdowns', label: 'Pannes', count: db.breakdowns.length },
                { key: 'repairs', label: 'Réparations', count: db.repairs.length },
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
              placeholder={tab === 'breakdowns' ? 'Rechercher une panne, un véhicule...' : 'Rechercher un garage, diagnostic...'}
              className="input-root pl-9"
            />
          </div>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="input-root lg:w-56">
            <option value="all">Tous les statuts</option>
            {tab === 'breakdowns'
              ? (Object.keys(breakdownStatusLabels) as Array<keyof typeof breakdownStatusLabels>).map((key) => (
                  <option key={key} value={key}>
                    {breakdownStatusLabels[key]}
                  </option>
                ))
              : (Object.keys(repairStatusLabels) as Array<keyof typeof repairStatusLabels>).map((key) => (
                  <option key={key} value={key}>
                    {repairStatusLabels[key]}
                  </option>
                ))}
          </select>
        </div>

        {tab === 'breakdowns' ? (
          breakdowns.length === 0 ? (
            <EmptyState
              title="Aucune panne trouvée"
              description="Ajustez les filtres ou déclarez une nouvelle panne."
              action={
                canReport ? (
                  <button type="button" onClick={() => setBreakdownOpen(true)} className="btn-primary-root">
                    <FiAlertTriangle className="h-4 w-4" />
                    Déclarer une panne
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
                    <th>Description</th>
                    <th>Constat</th>
                    <th>Gravité</th>
                    <th className="text-right">Kilométrage</th>
                    <th>Statut</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdowns.map((breakdown) => {
                    const vehicle = getVehicle(db, breakdown.vehicleId)
                    const driver = getDriver(db, breakdown.driverId)
                    const closed = ['repaired', 'closed'].includes(breakdown.status)
                    return (
                      <tr key={breakdown.id}>
                        <td>
                          <p className="text-xs font-semibold text-dark dark:text-white">{vehicleLabel(vehicle)}</p>
                          <p className="text-[11px] text-body dark:text-body-dark">{driverName(driver)}</p>
                        </td>
                        <td className="max-w-[280px] text-xs text-body dark:text-body-dark">{breakdown.description}</td>
                        <td className="whitespace-nowrap text-xs">{formatDate(breakdown.reportedAt)}</td>
                        <td>
                          <SeverityBadge severity={breakdown.severity} />
                        </td>
                        <td className="text-right text-xs">{formatNumber(breakdown.mileage)} km</td>
                        <td>
                          <BreakdownBadge status={breakdown.status} />
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => shareBreakdownOnWhatsApp(breakdown)}
                              className="btn-icon hover:border-success hover:text-success"
                              title="Partager sur WhatsApp"
                            >
                              <FiMessageCircle className="h-3.5 w-3.5" />
                            </button>
                            {canManage && !closed && (
                              <button
                                type="button"
                                onClick={() => openRepair(breakdown.id)}
                                className="btn-icon hover:border-primary hover:text-primary"
                                title="Enregistrer une réparation"
                              >
                                <FiTool className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canManage && breakdown.status !== 'closed' && (
                              <button
                                type="button"
                                onClick={() => closeBreakdown(breakdown.id)}
                                className="btn-icon hover:border-danger hover:text-danger"
                                title="Clôturer"
                              >
                                <FiXCircle className="h-3.5 w-3.5" />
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
          )
        ) : repairs.length === 0 ? (
          <EmptyState
            title="Aucune réparation trouvée"
            description="Les interventions enregistrées apparaîtront ici."
            action={
              canManage ? (
                <button type="button" onClick={() => openRepair()} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Nouvelle réparation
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
                  <th>Garage</th>
                  <th>Diagnostic</th>
                  <th>Période</th>
                  <th className="text-right">Estimé</th>
                  <th className="text-right">Réel</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {repairs.map((repair) => {
                  const vehicle = getVehicle(db, repair.vehicleId)
                  return (
                    <tr key={repair.id}>
                      <td className="text-xs font-semibold text-dark dark:text-white">{vehicleLabel(vehicle)}</td>
                      <td className="text-xs">{repair.garage}</td>
                      <td className="max-w-[260px] text-xs text-body dark:text-body-dark">
                        {repair.diagnosis}
                        {repair.parts && <p className="text-[11px]">Pièces : {repair.parts}</p>}
                      </td>
                      <td className="whitespace-nowrap text-xs">
                        {formatDate(repair.startDate)}
                        <p className="text-[11px] text-body dark:text-body-dark">au {formatDate(repair.endDate)}</p>
                      </td>
                      <td className="text-right text-xs">{formatMoney(repair.estimatedCost, currency)}</td>
                      <td className="text-right text-xs font-semibold">{formatMoney(repair.actualCost, currency)}</td>
                      <td>
                        <RepairBadge status={repair.status} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canReport && (
        <BreakdownFormModal open={breakdownOpen} onClose={() => setBreakdownOpen(false)} />
      )}
      {canManage && (
        <RepairFormModal
          open={repairOpen}
          onClose={() => {
            setRepairOpen(false)
            setRepairBreakdownId(undefined)
          }}
          initialBreakdownId={repairBreakdownId}
        />
      )}
    </div>
  )
}
