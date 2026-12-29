import { useMemo, useState } from 'react'
import {
  FiAlertTriangle,
  FiCalendar,
  FiCreditCard,
  FiDollarSign,
  FiPhone,
  FiPrinter,
  FiTrendingUp,
  FiTruck,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { DueBadge } from '../../../components/ui/StatusBadge'
import {
  advanceBalance,
  driverName,
  dueRemaining,
  frequencyLabels,
  getDriver,
  getDriverAdvances,
  getDriverAssignment,
  getDriverDebt,
  getDriverDues,
  getDriverPaymentRate,
  getDriverPayments,
  getVehicle,
  localDayKey,
  localMonthKey,
  resolveDueStatus,
  vehicleLabel,
  getReceiptGroup,
  hasDriverDays,
  isDriverDay,
  nextDriverDay,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import { openReceipt } from '../../../lib/receipt'
import DriverGpsShareCard from '../../gps/components/DriverGpsShareCard'
import BreakdownFormModal from '../../maintenance/components/BreakdownFormModal'

export default function DriverSpacePage() {
  const { db, currentUser } = useData()
  const [breakdownOpen, setBreakdownOpen] = useState(false)

  const driver = currentUser?.driverId ? getDriver(db, currentUser.driverId) : undefined
  const assignment = driver ? getDriverAssignment(db, driver.id) : undefined
  const vehicle = assignment ? getVehicle(db, assignment.vehicleId) : undefined
  const dues = driver ? getDriverDues(db, driver.id) : []
  const payments = driver ? getDriverPayments(db, driver.id) : []
  const advances = driver ? getDriverAdvances(db, driver.id) : []

  const stats = useMemo(() => {
    if (!driver) return null
    const month = localMonthKey(new Date())
    return {
      debt: getDriverDebt(db, driver.id),
      rate: getDriverPaymentRate(db, driver.id),
      advances: advances.reduce((total, advance) => total + advanceBalance(advance), 0),
      monthPaid: payments
        .filter((payment) => localMonthKey(payment.date) === month)
        .reduce((total, payment) => total + payment.amount, 0),
    }
  }, [db, driver, advances, payments])

  if (!driver || !stats) {
    return (
      <div className="reveal">
        <PageHeader eyebrow="Espace chauffeur" title="Mon espace" subtitle="Votre espace personnel." />
        <div className="card-root">
          <EmptyState
            title="Compte non rattaché"
            description="Votre compte n’est pas lié à une fiche chauffeur. Contactez le gestionnaire de l’agence."
          />
        </div>
      </div>
    )
  }

  const currency = db.company.currency
  const canReport = currentUser ? can(currentUser.role, 'breakdown.report') : false
  // Seules les échéances arrivées (aujourd'hui compris) comptent : d'anciennes
  // échéances générées à l'avance ne doivent pas apparaître comme impayées.
  const todayKey = localDayKey(new Date())
  const pastDues = dues.filter((due) => localDayKey(due.dueDate) <= todayKey)
  const openDues = pastDues.filter((due) => dueRemaining(due) > 0)

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Espace chauffeur"
        title={`Bonjour ${driver.firstName}`}
        subtitle="Votre véhicule, vos conditions de versement, vos reçus et votre solde."
        actions={
          canReport && vehicle ? (
            <button type="button" onClick={() => setBreakdownOpen(true)} className="btn-primary-root">
              <FiAlertTriangle className="h-4 w-4" />
              Signaler une panne
            </button>
          ) : undefined
        }
      />

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ma dette" value={formatMoney(stats.debt, currency)} icon={FiDollarSign} hint="Échéances échues" tone={stats.debt > 0 ? 'danger' : 'success'} />
        <StatCard label="Taux de paiement" value={`${stats.rate}%`} icon={FiTrendingUp} hint="Depuis le début" tone="primary" />
        <StatCard label="Versé ce mois" value={formatMoney(stats.monthPaid, currency)} icon={FiCalendar} hint="Mois en cours" tone="success" />
        <StatCard label="Avances en cours" value={formatMoney(stats.advances, currency)} icon={FiCreditCard} hint="Solde à rembourser" tone="warning" />
      </div>

      {vehicle && driver && <DriverGpsShareCard vehicleId={vehicle.id} driverId={driver.id} />}

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card-root p-5 lg:col-span-2">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Mon véhicule et mes conditions
          </h2>
          {assignment && vehicle ? (
            <div className="mt-4 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center bg-primary text-white">
                    <FiTruck className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-dark dark:text-white">{vehicleLabel(vehicle)}</p>
                    <p className="text-xs text-body dark:text-body-dark">
                      {vehicle.color} · {vehicle.year} · {vehicle.type}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Contrat</p>
                  <p className="text-sm font-bold text-dark dark:text-white">{assignment.number}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Montant attendu', formatMoney(assignment.expectedAmount, currency)],
                  ['Fréquence', frequencyLabels[assignment.frequency]],
                  ['Heure limite', assignment.dueTime],
                  hasDriverDays(assignment) && assignment.status === 'active'
                    ? [
                        `Jour chauffeur · 1/${assignment.driverDayEvery}`,
                        isDriverDay(assignment, todayISO()) ? 'Aujourd’hui' : formatDate(nextDriverDay(assignment)),
                      ]
                    : ['Véhicule', vehicle.plate],
                ].map(([label, value]) => (
                  <div key={label} className="border border-stroke/70 p-3 dark:border-[#353E4D]">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">{label}</p>
                    <p className="mt-1 text-xs font-bold text-dark dark:text-white">{value}</p>
                  </div>
                ))}
              </div>

              <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                {[
                  ['Début du contrat', formatDate(assignment.startDate)],
                  ['Fin du contrat', formatDate(assignment.endDate)],
                  ['Jours travaillés', assignment.workingDays || '—'],
                  ['Jours de repos', assignment.restDays || '—'],
                  ['Panne', assignment.breakdownTerms || '—'],
                  ['Absence', assignment.absenceTerms || '—'],
                ].map(([label, value]) => (
                  <div key={label} className="border-b border-stroke/50 pb-2 dark:border-[#353E4D]/60">
                    <dt className="font-semibold text-body dark:text-body-dark">{label}</dt>
                    <dd className="mt-0.5 text-dark dark:text-white">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : (
            <p className="mt-4 border border-stroke/70 p-4 text-sm text-body dark:border-[#353E4D] dark:text-body-dark">
              Aucune affectation active pour le moment.
            </p>
          )}
        </div>

        <div className="card-root p-5">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Ma fiche
          </h2>
          <p className="mt-4 text-lg font-extrabold text-dark dark:text-white">{driverName(driver)}</p>
          <p className="text-xs text-body dark:text-body-dark">{driver.code}</p>
          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 text-body dark:text-body-dark">
              <FiPhone className="h-3.5 w-3.5" />
              {driver.phone}
            </div>
            <div className="flex items-center gap-2 text-body dark:text-body-dark">
              <FiCreditCard className="h-3.5 w-3.5" />
              Permis {driver.licenseNumber} ({driver.licenseCategory})
            </div>
            <div className="flex items-center gap-2 text-body dark:text-body-dark">
              <FiCalendar className="h-3.5 w-3.5" />
              Permis expire le {driver.licenseExpiresAt ? formatDate(driver.licenseExpiresAt) : '—'}
            </div>
          </dl>
          <div className="mt-5 border-t border-stroke/70 pt-4 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Échéances impayées
            </p>
            <p className="mt-1 text-xl font-extrabold text-danger">{openDues.length}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="card-root">
          <div className="flex items-center justify-between border-b border-stroke/70 p-4 dark:border-[#353E4D]">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Mes échéances
            </h2>
            <span className="text-xs text-body dark:text-body-dark">{formatNumber(openDues.length)} impayée(s)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Période</th>
                  <th className="text-right">Attendu</th>
                  <th className="text-right">Reste</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {pastDues.slice(0, 10).map((due) => (
                  <tr key={due.id}>
                    <td className="whitespace-nowrap text-xs">
                      {localDayKey(due.periodStart) === localDayKey(due.periodEnd)
                        ? formatDate(due.periodEnd)
                        : `${formatDate(due.periodStart)} → ${formatDate(due.periodEnd)}`}
                    </td>
                    <td className="text-right text-xs">{formatMoney(due.expectedAmount, currency)}</td>
                    <td className={`text-right text-xs font-semibold ${dueRemaining(due) > 0 ? 'text-danger' : 'text-success'}`}>
                      {formatMoney(dueRemaining(due), currency)}
                    </td>
                    <td>
                      <DueBadge status={resolveDueStatus(due)} />
                    </td>
                  </tr>
                ))}
                {pastDues.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-sm text-body dark:text-body-dark">
                      Aucune échéance.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card-root">
          <div className="flex items-center justify-between border-b border-stroke/70 p-4 dark:border-[#353E4D]">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Mes versements
            </h2>
            <span className="text-xs text-body dark:text-body-dark">{formatNumber(payments.length)} reçu(s)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Reçu</th>
                  <th>Date</th>
                  <th className="text-right">Montant</th>
                  <th className="text-right">Reçu</th>
                </tr>
              </thead>
              <tbody>
                {payments.slice(0, 10).map((payment) => (
                  <tr key={payment.id}>
                    <td className="whitespace-nowrap font-mono text-xs font-medium text-primary dark:text-primary-light">{payment.receiptNumber}</td>
                    <td className="whitespace-nowrap text-xs">{formatDate(payment.date)}</td>
                    <td className="text-right text-xs font-bold">{formatMoney(payment.amount, currency)}</td>
                    <td>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => openReceipt(getReceiptGroup(db, payment), db)}
                          className="btn-icon"
                          title="Imprimer le reçu"
                        >
                          <FiPrinter className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-sm text-body dark:text-body-dark">
                      Aucun versement.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {advances.length > 0 && (
        <div className="card-root mt-6">
          <div className="border-b border-stroke/70 p-4 dark:border-[#353E4D]">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
              Mes avances
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Date</th>
                  <th>Motif</th>
                  <th className="text-right">Montant</th>
                  <th className="text-right">Solde</th>
                </tr>
              </thead>
              <tbody>
                {advances.map((advance) => (
                  <tr key={advance.id}>
                    <td className="text-xs font-semibold text-primary">{advance.reference}</td>
                    <td className="whitespace-nowrap text-xs">{formatDate(advance.date)}</td>
                    <td className="text-xs text-body dark:text-body-dark">{advance.reason}</td>
                    <td className="text-right text-xs">{formatMoney(advance.amount, currency)}</td>
                    <td className="text-right text-xs font-semibold text-danger">
                      {formatMoney(advanceBalance(advance), currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {canReport && vehicle && (
        <BreakdownFormModal
          open={breakdownOpen}
          onClose={() => setBreakdownOpen(false)}
          initialVehicleId={vehicle.id}
          restrictVehicleId={vehicle.id}
        />
      )}
    </div>
  )
}
