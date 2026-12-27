import { FiEdit, FiTool, FiUser } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import Modal from '../../../components/ui/Modal'
import { Badge, DocumentBadge, MaintenanceBadge, VehicleBadge } from '../../../components/ui/StatusBadge'
import {
  documentTypeLabels,
  driverName,
  getDocumentStatus,
  getDriver,
  getMaintenanceStatus,
  getVehicleAssignment,
  getVehicleDebt,
  getVehicleExpenses,
  getVehicleRevenue,
  maintenanceTypeLabels,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber } from '../../../lib/format'
import type { Vehicle } from '../../../types'

interface VehicleDetailModalProps {
  open: boolean
  onClose: () => void
  vehicle: Vehicle | null
  onEdit?: (vehicle: Vehicle) => void
}

export default function VehicleDetailModal({ open, onClose, vehicle, onEdit }: VehicleDetailModalProps) {
  const { db } = useData()
  if (!vehicle) return null

  const currency = db.company.currency
  const assignment = getVehicleAssignment(db, vehicle.id)
  const driver = assignment ? getDriver(db, assignment.driverId) : undefined
  const revenue = getVehicleRevenue(db, vehicle.id)
  const expenses = getVehicleExpenses(db, vehicle.id)
  const debt = getVehicleDebt(db, vehicle.id)
  const maintenance = db.maintenance
    .filter((task) => task.vehicleId === vehicle.id)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
    .slice(0, 5)
  const documents = db.documents.filter((document) => document.vehicleId === vehicle.id)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${vehicle.brand} ${vehicle.model}`}
      subtitle={`${vehicle.plate} · ${vehicle.code}`}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Fermer
          </button>
          {onEdit && (
            <button type="button" onClick={() => onEdit(vehicle)} className="btn-primary-root">
              <FiEdit className="h-4 w-4" />
              Modifier la fiche
            </button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Statut</p>
            <div className="mt-1.5">
              <VehicleBadge status={vehicle.status} />
            </div>
          </div>
          {[
            { label: 'Kilométrage', value: `${formatNumber(vehicle.mileage)} km` },
            { label: 'Recettes', value: formatMoney(revenue, currency) },
            { label: 'Dette liée', value: formatMoney(debt, currency) },
          ].map((item) => (
            <div key={item.label} className="border border-stroke/70 p-3 dark:border-[#353E4D]">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                {item.label}
              </p>
              <p className="mt-1.5 text-sm font-bold text-dark dark:text-white">{item.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Fiche technique
            </h3>
            <dl className="space-y-2 text-sm">
              {[
                ['Type', vehicle.type || '—'],
                ['Couleur', vehicle.color || '—'],
                ['Année', String(vehicle.year)],
                ['Places', String(vehicle.seats)],
                ['Châssis', vehicle.chassisNumber || '—'],
                ['Moteur', vehicle.engineNumber || '—'],
                ['Acquis le', formatDate(vehicle.acquiredAt)],
                ['Prix d’achat', formatMoney(vehicle.purchasePrice, currency)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-stroke/50 pb-2 dark:border-[#353E4D]/60">
                  <dt className="text-body dark:text-body-dark">{label}</dt>
                  <dd className="text-right font-semibold text-dark dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Affectation en cours
            </h3>
            {assignment && driver ? (
              <div className="border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 text-primary">
                  <FiUser className="h-4 w-4" />
                  <p className="text-sm font-extrabold">{driverName(driver)}</p>
                </div>
                <p className="mt-2 text-xs text-body dark:text-body-dark">
                  Du {formatDate(assignment.startDate)} au {formatDate(assignment.endDate)}
                </p>
                <p className="mt-1 text-xs text-body dark:text-body-dark">
                  {formatMoney(assignment.expectedAmount, currency)} · échéance {assignment.dueTime}
                </p>
                <div className="mt-3">
                  <Badge tone="primary">{assignment.number}</Badge>
                </div>
              </div>
            ) : (
              <p className="border border-stroke/70 p-4 text-sm text-body dark:border-[#353E4D] dark:text-body-dark">
                Aucune affectation active.
              </p>
            )}

            <h3 className="mb-3 mt-6 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Rentabilité
            </h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between border-b border-stroke/50 pb-2 dark:border-[#353E4D]/60">
                <dt className="text-body dark:text-body-dark">Recettes cumulées</dt>
                <dd className="font-semibold text-success">{formatMoney(revenue, currency)}</dd>
              </div>
              <div className="flex justify-between border-b border-stroke/50 pb-2 dark:border-[#353E4D]/60">
                <dt className="text-body dark:text-body-dark">Dépenses cumulées</dt>
                <dd className="font-semibold text-danger">{formatMoney(expenses, currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-body dark:text-body-dark">Résultat</dt>
                <dd className={`font-bold ${revenue - expenses >= 0 ? 'text-success' : 'text-danger'}`}>
                  {formatMoney(revenue - expenses, currency)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Entretiens récents
            </h3>
            <div className="space-y-2">
              {maintenance.length === 0 && (
                <p className="border border-stroke/70 p-4 text-sm text-body dark:border-[#353E4D] dark:text-body-dark">
                  Aucun entretien programmé.
                </p>
              )}
              {maintenance.map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-3 border border-stroke/70 p-3 dark:border-[#353E4D]">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-dark dark:text-white">
                      <FiTool className="mr-1 inline h-3 w-3" />
                      {task.title || maintenanceTypeLabels[task.type]}
                    </p>
                    <p className="text-[11px] text-body dark:text-body-dark">
                      {task.dueDate ? formatDate(task.dueDate) : '—'} · {formatNumber(task.dueMileage)} km
                    </p>
                  </div>
                  <MaintenanceBadge status={getMaintenanceStatus(task, vehicle.mileage)} />
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Documents
            </h3>
            <div className="space-y-2">
              {documents.length === 0 && (
                <p className="border border-stroke/70 p-4 text-sm text-body dark:border-[#353E4D] dark:text-body-dark">
                  Aucun document rattaché.
                </p>
              )}
              {documents.map((document) => (
                <div key={document.id} className="flex items-center justify-between gap-3 border border-stroke/70 p-3 dark:border-[#353E4D]">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-dark dark:text-white">{document.title}</p>
                    <p className="text-[11px] text-body dark:text-body-dark">
                      {documentTypeLabels[document.type]}
                      {document.expiresAt ? ` · ${formatDate(document.expiresAt)}` : ''}
                    </p>
                  </div>
                  <DocumentBadge status={getDocumentStatus(document)} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {vehicle.notes && (
          <div>
            <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Observations
            </h3>
            <p className="text-sm leading-relaxed text-body dark:text-body-dark">{vehicle.notes}</p>
          </div>
        )}
      </div>
    </Modal>
  )
}
