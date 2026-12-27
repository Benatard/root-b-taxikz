import { useMemo, useState } from 'react'
import {
  FiCalendar,
  FiDownload,
  FiExternalLink,
  FiPlus,
  FiSearch,
  FiTrendingDown,
  FiTruck,
  FiCreditCard,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import ShowMore from '../../../components/ui/ShowMore'
import { usePaged } from '../../../hooks/usePaged'
import StatCard from '../../../components/ui/StatCard'
import { MethodBadge } from '../../../components/ui/StatusBadge'
import { downloadCsv } from '../../../lib/csv'
import {
  driverName,
  expenseCategoryLabels,
  getDriver,
  getVehicle,
  localDayKey,
  localMonthKey,
  methodLabels,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import ExpenseFormModal from '../components/ExpenseFormModal'

export default function ExpensesPage() {
  const { db, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'expenses.manage') : false
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [formOpen, setFormOpen] = useState(false)

  const currency = db.company.currency
  const today = localDayKey(new Date())
  const month = localMonthKey(new Date())

  const stats = useMemo(() => {
    const todayExpenses = db.expenses.filter((expense) => localDayKey(expense.date) === today)
    const monthExpenses = db.expenses.filter((expense) => localMonthKey(expense.date) === month)
    return {
      today: todayExpenses.reduce((total, expense) => total + expense.amount, 0),
      month: monthExpenses.reduce((total, expense) => total + expense.amount, 0),
      total: db.expenses.reduce((total, expense) => total + expense.amount, 0),
      count: db.expenses.length,
    }
  }, [db.expenses, today, month])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.expenses
      .filter((expense) => {
        const vehicle = getVehicle(db, expense.vehicleId)
        const driver = getDriver(db, expense.driverId)
        const haystack = [
          expense.reference,
          expense.description,
          expense.paidBy,
          expenseCategoryLabels[expense.category],
          vehicleLabel(vehicle),
          driverName(driver),
        ]
          .join(' ')
          .toLowerCase()
        if (term && !haystack.includes(term)) return false
        if (categoryFilter !== 'all' && expense.category !== categoryFilter) return false
        if (fromDate && localDayKey(expense.date) < fromDate) return false
        if (toDate && localDayKey(expense.date) > toDate) return false
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [db, search, categoryFilter, fromDate, toDate])
  const paged = usePaged(filtered, [search, categoryFilter, fromDate, toDate].join('|'))

  const filteredTotal = filtered.reduce((total, expense) => total + expense.amount, 0)

  const exportCsv = () => {
    if (filtered.length === 0) return notify('Aucune dépense à exporter.', 'warning')
    downloadCsv(
      `depenses-${todayISO()}.csv`,
      filtered.map((expense) => ({
        Référence: expense.reference,
        Date: expense.date,
        Catégorie: expenseCategoryLabels[expense.category],
        Description: expense.description,
        Véhicule: vehicleLabel(getVehicle(db, expense.vehicleId)),
        Chauffeur: driverName(getDriver(db, expense.driverId)),
        Montant: expense.amount,
        Mode: methodLabels[expense.method],
        'Payé par': expense.paidBy,
      })),
    )
    notify('Export CSV généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Finances"
        title="Dépenses"
        subtitle="Carburant, réparations, entretien et frais généraux de l’agence."
        actions={
          <>
            <button type="button" onClick={exportCsv} className="btn-ghost-root">
              <FiDownload className="h-4 w-4" />
              Exporter
            </button>
            {canManage && (
              <button type="button" onClick={() => setFormOpen(true)} className="btn-primary-root">
                <FiPlus className="h-4 w-4" />
                Nouvelle dépense
              </button>
            )}
          </>
        }
      />

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Dépenses du jour" value={formatMoney(stats.today, currency)} icon={FiCalendar} hint="Sorties enregistrées aujourd'hui" tone="warning" />
        <StatCard label="Dépenses du mois" value={formatMoney(stats.month, currency)} icon={FiTrendingDown} hint="Mois en cours" tone="danger" />
        <StatCard label="Total historique" value={formatMoney(stats.total, currency)} icon={FiCreditCard} hint="Toutes les dépenses" />
        <StatCard label="Écritures" value={formatNumber(stats.count)} icon={FiTruck} hint="Justificatifs enregistrés" tone="neutral" />
      </div>

      <div className="card-root">
        <div className="grid grid-cols-1 gap-3 border-b border-stroke/70 p-4 dark:border-[#353E4D] lg:grid-cols-[1fr_200px_170px_170px] lg:items-center">
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par référence, description, véhicule..."
              className="input-root pl-9"
            />
          </div>
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="input-root">
            <option value="all">Toutes les catégories</option>
            {(Object.keys(expenseCategoryLabels) as Array<keyof typeof expenseCategoryLabels>).map((key) => (
              <option key={key} value={key}>
                {expenseCategoryLabels[key]}
              </option>
            ))}
          </select>
          <input type="date" className="input-root" value={fromDate} onChange={(event) => setFromDate(event.target.value)} aria-label="Du" />
          <input type="date" className="input-root" value={toDate} onChange={(event) => setToDate(event.target.value)} aria-label="Au" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stroke/70 bg-gray2/50 px-4 py-2.5 text-xs text-body dark:border-[#353E4D] dark:bg-[#232A36] dark:text-body-dark">
          <span>{formatNumber(filtered.length)} dépense(s) trouvée(s)</span>
          <span>
            Total filtré : <strong className="text-dark dark:text-white">{formatMoney(filteredTotal, currency)}</strong>
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucune dépense trouvée"
            description="Ajustez les filtres ou enregistrez une nouvelle dépense."
            action={
              canManage ? (
                <button type="button" onClick={() => setFormOpen(true)} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Nouvelle dépense
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Date</th>
                  <th>Catégorie</th>
                  <th>Description</th>
                  <th>Véhicule</th>
                  <th className="text-right">Montant</th>
                  <th>Mode</th>
                  <th className="text-right">Justificatif</th>
                </tr>
              </thead>
              <tbody>
                {paged.visible.map((expense) => {
                  const vehicle = getVehicle(db, expense.vehicleId)
                  const driver = getDriver(db, expense.driverId)
                  return (
                    <tr key={expense.id}>
                      <td className="whitespace-nowrap font-mono text-xs font-medium text-primary dark:text-primary-light">{expense.reference}</td>
                      <td className="whitespace-nowrap text-xs">{formatDate(expense.date)}</td>
                      <td className="text-xs">{expenseCategoryLabels[expense.category]}</td>
                      <td>
                        <p className="text-xs font-semibold text-dark dark:text-white">{expense.description}</p>
                        <p className="text-[11px] text-body dark:text-body-dark">
                          {expense.paidBy || '—'}
                          {driver ? ` · ${driverName(driver)}` : ''}
                        </p>
                      </td>
                      <td className="text-xs text-body dark:text-body-dark">{vehicle ? vehicleLabel(vehicle) : '—'}</td>
                      <td className="text-right text-xs font-bold text-danger">{formatMoney(expense.amount, currency)}</td>
                      <td>
                        <MethodBadge method={expense.method} />
                      </td>
                      <td>
                        <div className="flex justify-end">
                          {expense.receiptUrl ? (
                            <a
                              href={expense.receiptUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-icon"
                              title="Ouvrir le justificatif"
                            >
                              <FiExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <span className="text-xs text-body dark:text-body-dark">—</span>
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
        <ShowMore shown={paged.visible.length} total={paged.total} onMore={paged.showMore} onAll={paged.showAll} />
      </div>

      {canManage && <ExpenseFormModal open={formOpen} onClose={() => setFormOpen(false)} />}
    </div>
  )
}
