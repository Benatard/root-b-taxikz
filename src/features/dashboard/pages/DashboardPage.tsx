import {
  FiAlertTriangle,
  FiArrowRight,
  FiFileText,
  FiCheckCircle,
  FiCreditCard,
  FiDollarSign,
  FiTool,
  FiTrendingDown,
  FiTrendingUp,
  FiTruck,
  FiUsers,
} from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { useData } from '../../../app/DataProvider'
import PageHeader from '../../../components/ui/PageHeader'
import ProgressBar from '../../../components/ui/ProgressBar'
import StatCard from '../../../components/ui/StatCard'
import { Badge, DueBadge } from '../../../components/ui/StatusBadge'
import {
  driverName,
  getDashboardStats,
  getExpensesByDay,
  getNotifications,
  getPaymentsByDay,
  getTopDrivers,
  getTopVehicles,
  localDayKey,
  resolveDueStatus,
  vehicleLabel,
  formatPeriodLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber } from '../../../lib/format'
import { canAccessModule } from '../../../lib/permissions'

export default function DashboardPage() {
  const { db, currentUser } = useData()
  const role = currentUser?.role
  const currency = db.company.currency
  const stats = getDashboardStats(db)
  const paymentsByDay = getPaymentsByDay(db, 7)
  const expensesByDay = getExpensesByDay(db, 7)
  const topDrivers = getTopDrivers(db, 5)
  const topVehicles = getTopVehicles(db, 5)
  const alerts = getNotifications(db).slice(0, 5)
  const canSeePayments = role ? canAccessModule(role, 'payments') : false
  const canSeeDrivers = role ? canAccessModule(role, 'drivers') : false
  const canSeeVehicles = role ? canAccessModule(role, 'vehicles') : false
  const canSeeDebts = role ? canAccessModule(role, 'debts') : false
  const canSeeMaintenance = role ? canAccessModule(role, 'maintenance') : false

  const maxDay = Math.max(
    ...paymentsByDay.map((day) => day.total),
    ...expensesByDay.map((day) => day.total),
    1,
  )
  const maxDriver = Math.max(...topDrivers.map((item) => item.paid), 1)

  const recentPayments = [...db.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7)
  const todayKey = localDayKey(new Date())
  const todayDue = db.dues
    .filter((due) => resolveDueStatus(due) !== 'waived' && localDayKey(due.dueDate) <= todayKey)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
    .slice(0, 6)

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Vue d'ensemble"
        title="Tableau de bord"
        subtitle="Situation de l'agence calculée à partir des affectations, versements et dépenses réels."
        actions={
          <>
            {canSeeDebts && (
              <Link to="/app/dettes" className="btn-ghost-root">
                <FiAlertTriangle className="h-4 w-4" />
                Dettes
              </Link>
            )}
            {canSeePayments && (
              <Link to="/app/versements?new=1" className="btn-primary-root">
                <FiCreditCard className="h-4 w-4" />
                Nouveau versement
              </Link>
            )}
          </>
        }
      />

      <section className="bg-grid relative mb-6 overflow-hidden border border-primary/40 bg-[#13171F] shadow-glow">
        <div className="pointer-events-none absolute -left-32 -top-40 h-80 w-80 rounded-full bg-primary/25 blur-[100px]" />
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-2.5 font-mono text-[11px] text-white/45 sm:px-6">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
          synthèse du jour
          <span className="text-white/20">·</span>
          <span className="truncate">{db.company.name.toLowerCase()}</span>
        </div>
        <div className="relative grid grid-cols-1 gap-8 p-5 sm:p-6 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:p-8">
          <div>
            <h2 className="text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-white sm:text-[34px]">
              Votre parc, vos recettes,{' '}
              <span className="text-primary-light [text-shadow:0_0_24px_rgba(74,108,247,0.55)]">vos alertes.</span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/60">
              {stats.activeAssignments} affectations en cours, {stats.vehiclesInService} véhicules en
              service et {stats.overdueDrivers} chauffeur(s) en retard de versement.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {canSeeVehicles && (
                <Link to="/app/vehicules" className="btn-primary-root">
                  Voir le parc <FiArrowRight className="h-4 w-4" />
                </Link>
              )}
              {canSeeMaintenance && (
                <Link
                  to="/app/maintenance"
                  className="inline-flex items-center gap-2 border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.07]"
                >
                  Maintenance <FiTool className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px border border-white/[0.08] bg-white/[0.08]">
            {[
              {
                label: 'Attendu aujourd’hui',
                value: formatMoney(stats.expectedToday, currency),
                icon: FiDollarSign,
                tone: 'text-white',
              },
              {
                label: 'Reçu aujourd’hui',
                value: formatMoney(stats.receivedToday, currency),
                icon: FiCreditCard,
                tone: 'text-success',
              },
              {
                label: 'Restant aujourd’hui',
                value: formatMoney(stats.remainingToday, currency),
                icon: FiTrendingDown,
                tone: 'text-white',
              },
              {
                label: 'Dettes totales',
                value: formatMoney(stats.totalDebt, currency),
                icon: FiAlertTriangle,
                tone: 'text-warning',
              },
            ].map(({ label, value, icon: Icon, tone }) => (
              <div key={label} className="min-w-0 bg-[#1B2029] p-4">
                <p className="flex items-start gap-1.5 font-mono text-[10px] uppercase leading-tight tracking-wide text-white/45">
                  <Icon className="h-3.5 w-3.5 flex-shrink-0" />
                  <span>{label}</span>
                </p>
                <p className={`mt-2 truncate text-lg font-bold tabular-nums tracking-tight sm:text-xl ${tone}`}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Véhicules"
          value={formatNumber(stats.vehiclesTotal)}
          icon={FiTruck}
          hint={`${stats.vehiclesInService} en service · ${stats.vehiclesAvailable} disponibles`}
          tone="primary"
        />
        <StatCard
          label="Chauffeurs actifs"
          value={formatNumber(stats.driversActive)}
          icon={FiUsers}
          hint={`${db.drivers.length} chauffeurs au total`}
          tone="info"
        />
        <StatCard
          label="Recettes du mois"
          value={formatMoney(stats.revenueMonth, currency)}
          icon={FiTrendingUp}
          hint={`${stats.collectionRate}% du montant attendu`}
          tone="success"
        />
        <StatCard
          label="Dépenses du mois"
          value={formatMoney(stats.expensesMonth, currency)}
          icon={FiTrendingDown}
          hint={`Solde ${formatMoney(stats.balanceMonth, currency)}`}
          tone="danger"
        />
        <StatCard
          label="Affectations en cours"
          value={formatNumber(stats.activeAssignments)}
          icon={FiCheckCircle}
          hint="Véhicules confiés aux chauffeurs"
          tone="success"
        />
        <StatCard
          label="Véhicules en maintenance"
          value={formatNumber(stats.vehiclesMaintenance)}
          icon={FiTool}
          hint={`${stats.openBreakdowns} panne(s) en cours`}
          tone="warning"
        />
        <StatCard
          label="Chauffeurs en retard"
          value={formatNumber(stats.overdueDrivers)}
          icon={FiAlertTriangle}
          hint={`Dette totale ${formatMoney(stats.totalDebt, currency)}`}
          tone="danger"
        />
        <StatCard
          label="Documents à surveiller"
          value={formatNumber(stats.expiringDocuments)}
          icon={FiFileText}
          hint="Expirés ou expirant sous 30 jours"
          tone="info"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="card-root p-5 sm:p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                  Flux financiers
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-black dark:text-white">
                  Recettes et dépenses des 7 derniers jours
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-widest">
                <span className="flex items-center gap-1.5 text-primary">
                  <span className="h-2.5 w-2.5 bg-primary" /> Recettes
                </span>
                <span className="flex items-center gap-1.5 text-danger">
                  <span className="h-2.5 w-2.5 bg-danger" /> Dépenses
                </span>
              </div>
            </div>
            <div className="flex h-52 items-end gap-2 sm:gap-3">
              {paymentsByDay.map((day, index) => {
                const expense = expensesByDay[index]?.total ?? 0
                return (
                  <div key={day.key} className="flex h-full flex-1 flex-col justify-end">
                    <div className="group relative flex flex-1 items-end gap-1">
                      <div
                        className="w-full bg-gradient-to-t from-primary/70 to-primary transition-all duration-500"
                        style={{ height: `${Math.max(3, (day.total / maxDay) * 100)}%` }}
                      />
                      <div
                        className="w-full bg-gradient-to-t from-danger/60 to-danger transition-all duration-500"
                        style={{ height: `${Math.max(3, (expense / maxDay) * 100)}%` }}
                      />
                      <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 whitespace-nowrap bg-black px-2 py-1 text-[10px] font-semibold text-white group-hover:block">
                        +{formatMoney(day.total, currency)} / −{formatMoney(expense, currency)}
                      </span>
                    </div>
                    <span className="mt-2 text-center text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                      {day.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {canSeePayments && (
            <div className="card-root">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke/70 px-5 py-4 dark:border-[#353E4D] sm:px-6">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                    Encaissements
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold text-black dark:text-white">
                    Derniers versements
                  </h2>
                </div>
                <Link
                  to="/app/versements"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-primary"
                >
                  Tout voir <FiArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="table-root">
                  <thead>
                    <tr>
                      <th>Reçu</th>
                      <th>Chauffeur</th>
                      <th>Période</th>
                      <th>Mode</th>
                      <th className="text-right">Montant</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentPayments.map((payment) => {
                      const driver = db.drivers.find((item) => item.id === payment.driverId)
                      return (
                        <tr key={payment.id}>
                          <td className="whitespace-nowrap font-mono text-xs font-medium text-primary dark:text-primary-light">
                            {payment.receiptNumber}
                          </td>
                          <td className="text-sm font-semibold">{driverName(driver)}</td>
                          <td className="text-xs text-body dark:text-body-dark">
                            {formatPeriodLabel(payment.periodLabel)}
                          </td>
                          <td>
                            <Badge tone="info">{payment.method === 'cash' ? 'Espèces' : payment.method === 'mobile' ? 'Mobile' : payment.method === 'transfer' ? 'Virement' : 'Autre'}</Badge>
                          </td>
                          <td className="text-right text-sm font-bold">
                            {formatMoney(payment.amount, currency)}
                          </td>
                          <td className="whitespace-nowrap text-xs text-body dark:text-body-dark">
                            {formatDate(payment.date)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {canSeeVehicles && (
            <div className="card-root">
              <div className="flex items-center justify-between border-b border-stroke/70 px-5 py-4 dark:border-[#353E4D]">
                <h2 className="text-lg font-extrabold text-black dark:text-white">
                  Véhicules les plus rentables
                </h2>
                <Link to="/app/vehicules" className="text-xs font-semibold text-primary">
                  Voir le parc
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="table-root">
                  <thead>
                    <tr>
                      <th>Véhicule</th>
                      <th className="text-right">Recettes</th>
                      <th className="text-right">Dépenses</th>
                      <th className="text-right">Solde</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topVehicles.map(({ vehicle, revenue, expenses }) => (
                      <tr key={vehicle.id}>
                        <td className="text-sm font-semibold">{vehicleLabel(vehicle)}</td>
                        <td className="text-right text-xs font-semibold text-success">
                          {formatMoney(revenue, currency)}
                        </td>
                        <td className="text-right text-xs text-danger">
                          {formatMoney(expenses, currency)}
                        </td>
                        <td className="text-right text-xs font-bold">
                          {formatMoney(revenue - expenses, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card-root">
            <div className="flex items-center justify-between border-b border-stroke/70 px-5 py-4 dark:border-[#353E4D]">
              <h2 className="text-lg font-extrabold text-black dark:text-white">Alertes</h2>
              <Badge tone={alerts.length ? 'danger' : 'success'}>{alerts.length}</Badge>
            </div>
            <div className="divide-y divide-stroke/60 dark:divide-[#353E4D]">
              {alerts.length === 0 && (
                <p className="px-5 py-8 text-center text-sm text-body dark:text-body-dark">
                  Aucune alerte en cours.
                </p>
              )}
              {alerts.map((alert) => (
                <Link
                  key={alert.id}
                  to={alert.link}
                  className="flex items-start justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-primary/5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-dark dark:text-white">
                      {alert.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-body dark:text-body-dark">
                      {alert.message}
                    </p>
                  </div>
                  <FiAlertTriangle
                    className={`mt-0.5 h-4 w-4 flex-shrink-0 ${
                      alert.tone === 'danger'
                        ? 'text-danger'
                        : alert.tone === 'warning'
                          ? 'text-warning'
                          : 'text-info'
                    }`}
                  />
                </Link>
              ))}
            </div>
            <Link
              to="/app/notifications"
              className="block border-t border-stroke/70 px-5 py-3 text-center text-xs font-semibold text-primary hover:bg-primary/5 dark:border-[#353E4D]"
            >
              Toutes les notifications
            </Link>
          </div>

          {canSeeDrivers && (
            <div className="card-root">
              <div className="flex items-center justify-between border-b border-stroke/70 px-5 py-4 dark:border-[#353E4D]">
                <h2 className="text-lg font-extrabold text-black dark:text-white">Meilleurs payeurs</h2>
                <Badge tone="primary">Top 5</Badge>
              </div>
              <div className="space-y-4 p-5">
                {topDrivers.length === 0 && (
                  <p className="py-4 text-center text-sm text-body dark:text-body-dark">
                    Aucun versement enregistré.
                  </p>
                )}
                {topDrivers.map(({ driver, paid, rate }) => (
                  <div key={driver.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-semibold text-dark dark:text-white">
                        {driverName(driver)}
                      </p>
                      <span className="flex-shrink-0 text-xs font-bold text-primary">
                        {formatMoney(paid, currency)}
                      </span>
                    </div>
                    <ProgressBar value={paid} max={maxDriver} />
                    <p className="mt-1 text-[11px] text-body dark:text-body-dark">
                      Taux de paiement : {rate}%
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card-root">
            <div className="flex items-center justify-between border-b border-stroke/70 px-5 py-4 dark:border-[#353E4D]">
              <h2 className="text-lg font-extrabold text-black dark:text-white">Échéances récentes</h2>
              {canSeeDebts && (
                <Link to="/app/dettes" className="text-xs font-semibold text-primary">
                  Dettes
                </Link>
              )}
            </div>
            <div className="divide-y divide-stroke/60 dark:divide-[#353E4D]">
              {todayDue.map((due) => {
                const driver = db.drivers.find((item) => item.id === due.driverId)
                return (
                  <div key={due.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-dark dark:text-white">
                        {driverName(driver)}
                      </p>
                      <p className="text-[11px] text-body dark:text-body-dark">
                        {formatDate(due.dueDate)} · {formatMoney(due.expectedAmount, currency)}
                      </p>
                    </div>
                    <DueBadge status={resolveDueStatus(due)} />
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
