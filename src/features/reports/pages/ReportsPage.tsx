import { useMemo, useState } from 'react'
import {
  FiBarChart2,
  FiDollarSign,
  FiDownload,
  FiPrinter,
  FiTrendingDown,
  FiTrendingUp,
  FiTruck,
  FiUsers,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import Tabs from '../../../components/ui/Tabs'
import { downloadCsv } from '../../../lib/csv'
import {
  driverName,
  expenseCategoryLabels,
  getDriver,
  getDriverPaymentRate,
  getTotalDebt,
  getVehicle,
  localDayKey,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import type { ExpenseCategory } from '../../../types'

function startOfMonth(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
}

export default function ReportsPage() {
  const { db } = useData()
  const { notify } = useToast()
  const [tab, setTab] = useState('summary')
  const [fromDate, setFromDate] = useState(startOfMonth())
  const [toDate, setToDate] = useState(todayISO())

  const currency = db.company.currency
  const validRange = fromDate <= toDate

  const payments = useMemo(
    () =>
      db.payments.filter((payment) => {
        const key = localDayKey(payment.date)
        return key >= fromDate && key <= toDate
      }),
    [db.payments, fromDate, toDate],
  )

  const expenses = useMemo(
    () =>
      db.expenses.filter((expense) => {
        const key = localDayKey(expense.date)
        return key >= fromDate && key <= toDate
      }),
    [db.expenses, fromDate, toDate],
  )

  const revenue = payments.reduce((total, payment) => total + payment.amount, 0)
  const spending = expenses.reduce((total, expense) => total + expense.amount, 0)
  const net = revenue - spending
  const debt = getTotalDebt(db)

  const byDriver = useMemo(() => {
    const map = new Map<string, { driverId: string; amount: number; count: number }>()
    for (const payment of payments) {
      const current = map.get(payment.driverId) ?? { driverId: payment.driverId, amount: 0, count: 0 }
      current.amount += payment.amount
      current.count += 1
      map.set(payment.driverId, current)
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount)
  }, [payments])

  const byVehicle = useMemo(() => {
    const map = new Map<string, { vehicleId: string; revenue: number; expenses: number; count: number }>()
    for (const payment of payments) {
      const current = map.get(payment.vehicleId) ?? { vehicleId: payment.vehicleId, revenue: 0, expenses: 0, count: 0 }
      current.revenue += payment.amount
      current.count += 1
      map.set(payment.vehicleId, current)
    }
    for (const expense of expenses) {
      if (!expense.vehicleId) continue
      const current = map.get(expense.vehicleId) ?? { vehicleId: expense.vehicleId, revenue: 0, expenses: 0, count: 0 }
      current.expenses += expense.amount
      map.set(expense.vehicleId, current)
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue)
  }, [payments, expenses])

  const byCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, number>()
    for (const expense of expenses) {
      map.set(expense.category, (map.get(expense.category) ?? 0) + expense.amount)
    }
    return [...map.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
  }, [expenses])

  const maxCategory = byCategory[0]?.amount ?? 0

  const exportSummary = () => {
    if (!validRange) return notify('La période sélectionnée est invalide.', 'error')
    downloadCsv(`rapport-${fromDate}-${toDate}.csv`, [
      { Indicateur: 'Recettes', Valeur: revenue, Devise: currency },
      { Indicateur: 'Dépenses', Valeur: spending, Devise: currency },
      { Indicateur: 'Résultat net', Valeur: net, Devise: currency },
      { Indicateur: 'Dette totale', Valeur: debt, Devise: currency },
      { Indicateur: 'Nombre de versements', Valeur: payments.length, Devise: '' },
      { Indicateur: 'Période', Valeur: `${fromDate} au ${toDate}`, Devise: '' },
    ])
    notify('Rapport exporté.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Pilotage"
        title="Rapports"
        subtitle="Synthèse financière et performance du parc sur une période."
        actions={
          <>
            <button type="button" onClick={() => window.print()} className="btn-ghost-root">
              <FiPrinter className="h-4 w-4" />
              Imprimer
            </button>
            <button type="button" onClick={exportSummary} className="btn-primary-root">
              <FiDownload className="h-4 w-4" />
              Exporter
            </button>
          </>
        }
      />

      <div className="mb-6 flex flex-col gap-3 border border-stroke/70 bg-white p-4 dark:border-[#353E4D] dark:bg-gray-dark sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label-root">Du</label>
          <input type="date" className="input-root" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
        </div>
        <div className="flex-1">
          <label className="label-root">Au</label>
          <input type="date" className="input-root" value={toDate} onChange={(event) => setToDate(event.target.value)} />
        </div>
        {!validRange && (
          <p className="text-xs font-semibold text-danger">La date de début doit précéder la date de fin.</p>
        )}
      </div>

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Recettes" value={formatMoney(revenue, currency)} icon={FiTrendingUp} hint={`${formatNumber(payments.length)} versement(s)`} tone="success" />
        <StatCard label="Dépenses" value={formatMoney(spending, currency)} icon={FiTrendingDown} hint={`${formatNumber(expenses.length)} écriture(s)`} tone="danger" />
        <StatCard label="Résultat net" value={formatMoney(net, currency)} icon={FiDollarSign} hint="Recettes moins dépenses" tone={net >= 0 ? 'primary' : 'warning'} />
        <StatCard label="Dette actuelle" value={formatMoney(debt, currency)} icon={FiBarChart2} hint="Toutes échéances échues" tone="warning" />
      </div>

      <div className="card-root">
        <div className="border-b border-stroke/70 p-4 dark:border-[#353E4D]">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { key: 'summary', label: 'Synthèse', count: byCategory.length },
              { key: 'drivers', label: 'Chauffeurs', count: byDriver.length },
              { key: 'vehicles', label: 'Véhicules', count: byVehicle.length },
            ]}
          />
        </div>

        {tab === 'summary' && (
          <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                Dépenses par catégorie
              </h3>
              {byCategory.length === 0 ? (
                <p className="border border-stroke/70 p-6 text-sm text-body dark:border-[#353E4D] dark:text-body-dark">
                  Aucune dépense sur la période.
                </p>
              ) : (
                <div className="space-y-4">
                  {byCategory.map((item) => (
                    <div key={item.category}>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                        <span className="font-semibold text-dark dark:text-white">{expenseCategoryLabels[item.category]}</span>
                        <span className="text-body dark:text-body-dark">{formatMoney(item.amount, currency)}</span>
                      </div>
                      <div className="h-2 w-full bg-gray2 dark:bg-[#232A36]">
                        <div
                          className="h-2 bg-primary"
                          style={{ width: `${maxCategory ? Math.max(3, Math.round((item.amount / maxCategory) * 100)) : 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                Lecture rapide
              </h3>
              <dl className="space-y-3 text-sm">
                {[
                  ['Période analysée', `${formatDate(fromDate)} → ${formatDate(toDate)}`],
                  ['Panier moyen par versement', formatMoney(payments.length ? revenue / payments.length : 0, currency)],
                  ['Dépense moyenne', formatMoney(expenses.length ? spending / expenses.length : 0, currency)],
                  ['Chauffeurs ayant payé', formatNumber(byDriver.length)],
                  ['Véhicules mouvementés', formatNumber(byVehicle.length)],
                  ['Marge nette', `${revenue ? Math.round((net / revenue) * 100) : 0}%`],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-4 border-b border-stroke/50 pb-2 dark:border-[#353E4D]/60">
                    <dt className="text-body dark:text-body-dark">{label}</dt>
                    <dd className="text-right font-bold text-dark dark:text-white">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}

        {tab === 'drivers' && (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Chauffeur</th>
                  <th>Code</th>
                  <th className="text-right">Versements</th>
                  <th className="text-right">Total encaissé</th>
                  <th className="text-right">Taux global</th>
                </tr>
              </thead>
              <tbody>
                {byDriver.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-sm text-body dark:text-body-dark">
                      Aucun versement sur la période.
                    </td>
                  </tr>
                )}
                {byDriver.map((item) => {
                  const driver = getDriver(db, item.driverId)
                  return (
                    <tr key={item.driverId}>
                      <td className="text-xs font-semibold text-dark dark:text-white">{driverName(driver)}</td>
                      <td className="text-xs text-body dark:text-body-dark">{driver?.code ?? '—'}</td>
                      <td className="text-right text-xs">{item.count}</td>
                      <td className="text-right text-xs font-bold">{formatMoney(item.amount, currency)}</td>
                      <td className="text-right text-xs">{getDriverPaymentRate(db, item.driverId)}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'vehicles' && (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Véhicule</th>
                  <th>Immatriculation</th>
                  <th className="text-right">Recettes</th>
                  <th className="text-right">Dépenses</th>
                  <th className="text-right">Résultat</th>
                </tr>
              </thead>
              <tbody>
                {byVehicle.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-sm text-body dark:text-body-dark">
                      Aucun mouvement sur la période.
                    </td>
                  </tr>
                )}
                {byVehicle.map((item) => {
                  const vehicle = getVehicle(db, item.vehicleId)
                  const result = item.revenue - item.expenses
                  return (
                    <tr key={item.vehicleId}>
                      <td className="text-xs font-semibold text-dark dark:text-white">{vehicleLabel(vehicle)}</td>
                      <td className="text-xs text-body dark:text-body-dark">{vehicle?.plate ?? '—'}</td>
                      <td className="text-right text-xs font-semibold text-success">{formatMoney(item.revenue, currency)}</td>
                      <td className="text-right text-xs font-semibold text-danger">{formatMoney(item.expenses, currency)}</td>
                      <td className={`text-right text-xs font-bold ${result >= 0 ? 'text-success' : 'text-danger'}`}>
                        {formatMoney(result, currency)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-root p-5">
          <FiUsers className="h-5 w-5 text-primary" />
          <p className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Chauffeurs actifs</p>
          <p className="mt-1 text-lg font-extrabold text-dark dark:text-white">
            {formatNumber(db.drivers.filter((driver) => driver.status === 'active').length)}
          </p>
        </div>
        <div className="card-root p-5">
          <FiTruck className="h-5 w-5 text-primary" />
          <p className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Véhicules en service</p>
          <p className="mt-1 text-lg font-extrabold text-dark dark:text-white">
            {formatNumber(db.vehicles.filter((vehicle) => vehicle.status === 'in_service').length)}
          </p>
        </div>
        <div className="card-root p-5">
          <FiBarChart2 className="h-5 w-5 text-primary" />
          <p className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Affectations actives</p>
          <p className="mt-1 text-lg font-extrabold text-dark dark:text-white">
            {formatNumber(db.assignments.filter((assignment) => assignment.status === 'active').length)}
          </p>
        </div>
      </div>
    </div>
  )
}
