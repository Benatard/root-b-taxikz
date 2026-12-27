import { FiEdit, FiTruck } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import Modal from '../../../components/ui/Modal'
import { Badge, DriverBadge, DueBadge } from '../../../components/ui/StatusBadge'
import {
  advanceBalance,
  driverName,
  dueRemaining,
  frequencyLabels,
  getDriverAdvances,
  getDriverAssignment,
  getDriverDebt,
  getDriverDues,
  localDayKey,
  getDriverPaymentRate,
  getDriverPayments,
  getVehicle,
  resolveDueStatus,
  vehicleLabel,
  formatPeriodLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber } from '../../../lib/format'
import type { Driver } from '../../../types'

interface DriverDetailModalProps {
  open: boolean
  onClose: () => void
  driver: Driver | null
  onEdit?: (driver: Driver) => void
}

export default function DriverDetailModal({ open, onClose, driver, onEdit }: DriverDetailModalProps) {
  const { db } = useData()
  if (!driver) return null

  const currency = db.company.currency
  const assignment = getDriverAssignment(db, driver.id)
  const vehicle = assignment ? getVehicle(db, assignment.vehicleId) : undefined
  const debt = getDriverDebt(db, driver.id)
  const rate = getDriverPaymentRate(db, driver.id)
  const payments = getDriverPayments(db, driver.id).slice(0, 6)
  const todayKey = localDayKey(new Date())
  const pastDues = getDriverDues(db, driver.id).filter((due) => localDayKey(due.dueDate) <= todayKey)
  const dues = pastDues.slice(0, 6)
  const advances = getDriverAdvances(db, driver.id).filter((item) => advanceBalance(item) > 0)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={driverName(driver)}
      subtitle={`${driver.code} · ${driver.phone}`}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Fermer
          </button>
          {onEdit && (
            <button type="button" onClick={() => onEdit(driver)} className="btn-primary-root">
              <FiEdit className="h-4 w-4" />
              Modifier la fiche
            </button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Statut', value: <DriverBadge status={driver.status} /> },
            { label: 'Taux de paiement', value: `${rate}%` },
            { label: 'Dette actuelle', value: formatMoney(debt, currency) },
            {
              label: 'Avances en cours',
              value: formatMoney(
                advances.reduce((total, advance) => total + advanceBalance(advance), 0),
                currency,
              ),
            },
          ].map((item) => (
            <div key={item.label} className="border border-stroke/70 p-3 dark:border-[#353E4D]">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                {item.label}
              </p>
              <div className="mt-1.5 text-sm font-bold text-dark dark:text-white">{item.value}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Informations personnelles
            </h3>
            <dl className="space-y-2 text-sm">
              {[
                ['Sexe', driver.gender === 'M' ? 'Masculin' : 'Féminin'],
                ['Naissance', driver.birthDate ? formatDate(driver.birthDate) : '—'],
                ['Adresse', driver.address || '—'],
                ['Urgence', driver.emergencyContact || '—'],
                ['Engagé le', formatDate(driver.hiredAt)],
                ['Permis', `${driver.licenseNumber} (${driver.licenseCategory})`],
                ['Permis expire', driver.licenseExpiresAt ? formatDate(driver.licenseExpiresAt) : '—'],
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
            {assignment && vehicle ? (
              <div className="border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 text-primary">
                  <FiTruck className="h-4 w-4" />
                  <p className="text-sm font-extrabold">{vehicleLabel(vehicle)}</p>
                </div>
                <p className="mt-2 text-xs text-body dark:text-body-dark">
                  Du {formatDate(assignment.startDate)} au {formatDate(assignment.endDate)}
                </p>
                <p className="mt-1 text-xs text-body dark:text-body-dark">
                  {formatMoney(assignment.expectedAmount, currency)} ·{' '}
                  {frequencyLabels[assignment.frequency]} · échéance {assignment.dueTime}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge tone="primary">{assignment.number}</Badge>
                  <Badge tone="neutral">{assignment.workingDays}</Badge>
                </div>
              </div>
            ) : (
              <p className="border border-stroke/70 p-4 text-sm text-body dark:border-[#353E4D] dark:text-body-dark">
                Aucune affectation active.
              </p>
            )}

            <h3 className="mb-3 mt-6 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Observations
            </h3>
            <p className="text-sm leading-relaxed text-body dark:text-body-dark">
              {driver.notes || 'Aucune observation.'}
            </p>
          </div>
        </div>

        <div>
          <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Dernières échéances
          </h3>
          <div className="overflow-x-auto border border-stroke/70 dark:border-[#353E4D]">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Échéance</th>
                  <th className="text-right">Attendu</th>
                  <th className="text-right">Payé</th>
                  <th className="text-right">Reste</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {dues.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-sm text-body dark:text-body-dark">
                      Aucune échéance.
                    </td>
                  </tr>
                )}
                {dues.map((due) => (
                  <tr key={due.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(due.dueDate)}</td>
                    <td className="text-right text-xs">{formatMoney(due.expectedAmount, currency)}</td>
                    <td className="text-right text-xs font-semibold text-success">
                      {formatMoney(due.paidAmount, currency)}
                    </td>
                    <td className="text-right text-xs font-semibold text-danger">
                      {formatMoney(dueRemaining(due), currency)}
                    </td>
                    <td>
                      <DueBadge status={resolveDueStatus(due)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Derniers versements
          </h3>
          <div className="overflow-x-auto border border-stroke/70 dark:border-[#353E4D]">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Reçu</th>
                  <th>Période</th>
                  <th>Date</th>
                  <th className="text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-sm text-body dark:text-body-dark">
                      Aucun versement.
                    </td>
                  </tr>
                )}
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="whitespace-nowrap font-mono text-xs font-medium text-primary dark:text-primary-light">{payment.receiptNumber}</td>
                    <td className="text-xs text-body dark:text-body-dark">{formatPeriodLabel(payment.periodLabel)}</td>
                    <td className="whitespace-nowrap text-xs">{formatDate(payment.date)}</td>
                    <td className="text-right text-xs font-bold">
                      {formatMoney(payment.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-body dark:text-body-dark">
          <span>
            Versements cumulés :{' '}
            <strong className="text-dark dark:text-white">
              {formatMoney(
                getDriverPayments(db, driver.id).reduce((total, payment) => total + payment.amount, 0),
                currency,
              )}
            </strong>
          </span>
          <span>
            Échéances : <strong className="text-dark dark:text-white">{formatNumber(pastDues.length)}</strong>
          </span>
        </div>
      </div>
    </Modal>
  )
}
