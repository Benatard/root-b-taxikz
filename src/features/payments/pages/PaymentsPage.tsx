import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  FiCalendar,
  FiCreditCard,
  FiDollarSign,
  FiDownload,
  FiPlus,
  FiPrinter,
  FiSearch,
  FiTrendingUp,
  FiZap,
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
  formatPeriodLabel,
  getDriver,
  getReceiptGroup,
  getVehicle,
  localDayKey,
  localMonthKey,
  methodLabels,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import { openReceipt } from '../../../lib/receipt'
import type { Payment } from '../../../types'
import PaymentFormModal from '../components/PaymentFormModal'

export default function PaymentsPage() {
  const { db, currentUser } = useData()
  const { notify } = useToast()
  const canRecord = currentUser ? can(currentUser.role, 'payments.record') : false
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [lastPayments, setLastPayments] = useState<Payment[]>([])
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    if (searchParams.get('new') !== '1' || !canRecord) return
    setFormOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams, canRecord])

  const currency = db.company.currency
  const today = localDayKey(new Date())
  const month = localMonthKey(new Date())

  const stats = useMemo(() => {
    const todayPayments = db.payments.filter((payment) => localDayKey(payment.date) === today)
    const monthPayments = db.payments.filter((payment) => localMonthKey(payment.date) === month)
    return {
      todayAmount: todayPayments.reduce((total, payment) => total + payment.amount, 0),
      todayCount: todayPayments.length,
      monthAmount: monthPayments.reduce((total, payment) => total + payment.amount, 0),
      totalAmount: db.payments.reduce((total, payment) => total + payment.amount, 0),
      totalCount: db.payments.length,
    }
  }, [db.payments, today, month])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.payments
      .filter((payment) => {
        const driver = getDriver(db, payment.driverId)
        const vehicle = getVehicle(db, payment.vehicleId)
        const haystack = [
          payment.receiptNumber,
          payment.reference,
          formatPeriodLabel(payment.periodLabel),
          driverName(driver),
          vehicleLabel(vehicle),
        ]
          .join(' ')
          .toLowerCase()
        if (term && !haystack.includes(term)) return false
        if (methodFilter !== 'all' && payment.method !== methodFilter) return false
        if (fromDate && localDayKey(payment.date) < fromDate) return false
        if (toDate && localDayKey(payment.date) > toDate) return false
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [db, search, methodFilter, fromDate, toDate])

  const paged = usePaged(filtered, [search, methodFilter, fromDate, toDate].join('|'))
  const filteredTotal = filtered.reduce((total, payment) => total + payment.amount, 0)

  const exportCsv = () => {
    if (filtered.length === 0) return notify('Aucun versement à exporter.', 'warning')
    downloadCsv(
      `versements-${todayISO()}.csv`,
      filtered.map((payment) => ({
        Reçu: payment.receiptNumber,
        Date: payment.date,
        Chauffeur: driverName(getDriver(db, payment.driverId)),
        Véhicule: vehicleLabel(getVehicle(db, payment.vehicleId)),
        Période: formatPeriodLabel(payment.periodLabel),
        Montant: payment.amount,
        Mode: methodLabels[payment.method],
        Référence: payment.reference,
      })),
    )
    notify('Export CSV généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Finances"
        title="Versements"
        subtitle="Encaissements des chauffeurs, reçus et suivi quotidien des recettes."
        actions={
          <>
            <button type="button" onClick={exportCsv} className="btn-ghost-root">
              <FiDownload className="h-4 w-4" />
              Exporter
            </button>
            {canRecord && (
              <Link to="/app/versements-du-jour" className="btn-ghost-root">
                <FiZap className="h-4 w-4" />
                Versements du jour
              </Link>
            )}
            {canRecord && (
              <button type="button" onClick={() => setFormOpen(true)} className="btn-primary-root">
                <FiPlus className="h-4 w-4" />
                Enregistrer un versement
              </button>
            )}
          </>
        }
      />

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Encaissé aujourd'hui" value={formatMoney(stats.todayAmount, currency)} icon={FiDollarSign} hint={`${formatNumber(stats.todayCount)} versement(s)`} tone="success" />
        <StatCard label="Recettes du mois" value={formatMoney(stats.monthAmount, currency)} icon={FiTrendingUp} hint="Mois en cours" tone="primary" />
        <StatCard label="Cumul encaissé" value={formatMoney(stats.totalAmount, currency)} icon={FiCreditCard} hint="Tous les versements" />
        <StatCard label="Reçus émis" value={formatNumber(stats.totalCount)} icon={FiCalendar} hint="Historique complet" tone="neutral" />
      </div>

      {lastPayments.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-success/30 bg-success/5 px-4 py-3">
          <p className="text-xs font-semibold text-dark dark:text-white">
            Dernier reçu : {lastPayments[0].receiptNumber} —{' '}
            {formatMoney(lastPayments.reduce((total, payment) => total + payment.amount, 0), currency)}
            {lastPayments.length > 1 ? ` (${lastPayments.length} échéances)` : ''}
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => openReceipt(lastPayments, db)} className="btn-ghost-root px-3 py-1.5 text-xs">
              <FiPrinter className="h-3.5 w-3.5" />
              Imprimer
            </button>
            <button type="button" onClick={() => setLastPayments([])} className="text-xs font-semibold text-body hover:text-dark dark:text-body-dark dark:hover:text-white">
              Masquer
            </button>
          </div>
        </div>
      )}

      <div className="card-root">
        <div className="grid grid-cols-1 gap-3 border-b border-stroke/70 p-4 dark:border-[#353E4D] lg:grid-cols-[1fr_180px_170px_170px] lg:items-center">
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par reçu, chauffeur, véhicule..."
              className="input-root pl-9"
            />
          </div>
          <select value={methodFilter} onChange={(event) => setMethodFilter(event.target.value)} className="input-root">
            <option value="all">Tous les modes</option>
            <option value="cash">Espèces</option>
            <option value="mobile">Mobile Money</option>
            <option value="transfer">Virement</option>
            <option value="other">Autre</option>
          </select>
          <input type="date" className="input-root" value={fromDate} onChange={(event) => setFromDate(event.target.value)} aria-label="Du" />
          <input type="date" className="input-root" value={toDate} onChange={(event) => setToDate(event.target.value)} aria-label="Au" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stroke/70 bg-gray2/50 px-4 py-2.5 text-xs text-body dark:border-[#353E4D] dark:bg-[#232A36] dark:text-body-dark">
          <span>
            {formatNumber(filtered.length)} versement(s) trouvé(s)
          </span>
          <span>
            Total filtré : <strong className="text-dark dark:text-white">{formatMoney(filteredTotal, currency)}</strong>
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucun versement trouvé"
            description="Ajustez les filtres ou enregistrez un nouveau versement."
            action={
              canRecord ? (
                <button type="button" onClick={() => setFormOpen(true)} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Enregistrer un versement
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Reçu</th>
                  <th>Date</th>
                  <th>Chauffeur</th>
                  <th>Période</th>
                  <th className="text-right">Montant</th>
                  <th>Mode</th>
                  <th className="text-right">Reste après</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.visible.map((payment) => {
                  const driver = getDriver(db, payment.driverId)
                  const vehicle = getVehicle(db, payment.vehicleId)
                  return (
                    <tr key={payment.id}>
                      <td className="whitespace-nowrap font-mono text-xs font-medium text-primary dark:text-primary-light">{payment.receiptNumber}</td>
                      <td className="whitespace-nowrap text-xs">{formatDate(payment.date)}</td>
                      <td>
                        <p className="text-xs font-semibold text-dark dark:text-white">{driverName(driver)}</p>
                        <p className="text-[11px] text-body dark:text-body-dark">{vehicle ? vehicleLabel(vehicle) : '—'}</p>
                      </td>
                      <td className="text-xs text-body dark:text-body-dark">{formatPeriodLabel(payment.periodLabel)}</td>
                      <td className="text-right text-xs font-bold">{formatMoney(payment.amount, currency)}</td>
                      <td>
                        <MethodBadge method={payment.method} />
                      </td>
                      <td className="text-right text-xs text-body dark:text-body-dark">
                        {formatMoney(payment.remainingAfter, currency)}
                      </td>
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
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <ShowMore shown={paged.visible.length} total={paged.total} onMore={paged.showMore} onAll={paged.showAll} />
      </div>

      {canRecord && (
        <PaymentFormModal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          onRecorded={(payments) => setLastPayments(payments)}
        />
      )}
    </div>
  )
}
