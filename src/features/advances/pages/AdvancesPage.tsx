import { useMemo, useState } from 'react'
import {
  FiCreditCard,
  FiDollarSign,
  FiDownload,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrendingUp,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { Badge } from '../../../components/ui/StatusBadge'
import { downloadCsv } from '../../../lib/csv'
import { advanceBalance, driverName, getDriver } from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import type { Advance } from '../../../types'
import AdvanceFormModal from '../components/AdvanceFormModal'
import RepayAdvanceModal from '../components/RepayAdvanceModal'

export default function AdvancesPage() {
  const { db, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'advances.manage') : false
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [repayTarget, setRepayTarget] = useState<Advance | null>(null)

  const currency = db.company.currency

  const stats = useMemo(() => {
    const total = db.advances.reduce((sum, advance) => sum + advance.amount, 0)
    const outstanding = db.advances.reduce((sum, advance) => sum + advanceBalance(advance), 0)
    return {
      total,
      outstanding,
      recovered: total - outstanding,
      open: db.advances.filter((advance) => advanceBalance(advance) > 0).length,
    }
  }, [db.advances])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.advances
      .filter((advance) => {
        const driver = getDriver(db, advance.driverId)
        const haystack = [advance.reference, advance.reason, advance.repaymentMode, driverName(driver)]
          .join(' ')
          .toLowerCase()
        if (term && !haystack.includes(term)) return false
        if (statusFilter === 'open' && advanceBalance(advance) <= 0) return false
        if (statusFilter === 'closed' && advanceBalance(advance) > 0) return false
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [db, search, statusFilter])

  const exportCsv = () => {
    if (filtered.length === 0) return notify('Aucune avance à exporter.', 'warning')
    downloadCsv(
      `avances-${todayISO()}.csv`,
      filtered.map((advance) => ({
        Référence: advance.reference,
        Date: advance.date,
        Chauffeur: driverName(getDriver(db, advance.driverId)),
        Montant: advance.amount,
        Remboursé: advance.repaidAmount,
        Solde: advanceBalance(advance),
        Motif: advance.reason,
      })),
    )
    notify('Export CSV généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Finances"
        title="Avances"
        subtitle="Avances accordées aux chauffeurs, remboursements et soldes en cours."
        actions={
          <>
            <button type="button" onClick={exportCsv} className="btn-ghost-root">
              <FiDownload className="h-4 w-4" />
              Exporter
            </button>
            {canManage && (
              <button type="button" onClick={() => setFormOpen(true)} className="btn-primary-root">
                <FiPlus className="h-4 w-4" />
                Nouvelle avance
              </button>
            )}
          </>
        }
      />

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Avances accordées" value={formatMoney(stats.total, currency)} icon={FiDollarSign} hint="Cumul historique" />
        <StatCard label="Solde à récupérer" value={formatMoney(stats.outstanding, currency)} icon={FiCreditCard} hint="Avances non remboursées" tone="warning" />
        <StatCard label="Déjà récupéré" value={formatMoney(stats.recovered, currency)} icon={FiTrendingUp} hint="Remboursements reçus" tone="success" />
        <StatCard label="Avances en cours" value={formatNumber(stats.open)} icon={FiRefreshCw} hint="Soldes ouverts" tone="primary" />
      </div>

      <div className="card-root">
        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#353E4D] lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par référence, chauffeur ou motif..."
              className="input-root pl-9"
            />
          </div>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="input-root lg:w-52">
            <option value="all">Toutes les avances</option>
            <option value="open">Soldes ouverts</option>
            <option value="closed">Soldées</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucune avance trouvée"
            description="Ajustez les filtres ou accordez une nouvelle avance."
            action={
              canManage ? (
                <button type="button" onClick={() => setFormOpen(true)} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Nouvelle avance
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
                  <th>Chauffeur</th>
                  <th>Motif</th>
                  <th className="text-right">Montant</th>
                  <th className="text-right">Remboursé</th>
                  <th className="text-right">Solde</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((advance) => {
                  const driver = getDriver(db, advance.driverId)
                  const balance = advanceBalance(advance)
                  return (
                    <tr key={advance.id}>
                      <td className="whitespace-nowrap font-mono text-xs font-medium text-primary dark:text-primary-light">{advance.reference}</td>
                      <td className="whitespace-nowrap text-xs">{formatDate(advance.date)}</td>
                      <td className="text-xs">
                        <p className="font-semibold text-dark dark:text-white">{driverName(driver)}</p>
                        <p className="text-[11px] text-body dark:text-body-dark">{driver?.phone ?? '—'}</p>
                      </td>
                      <td className="text-xs text-body dark:text-body-dark">{advance.reason}</td>
                      <td className="text-right text-xs font-semibold">{formatMoney(advance.amount, currency)}</td>
                      <td className="text-right text-xs font-semibold text-success">{formatMoney(advance.repaidAmount, currency)}</td>
                      <td className="text-right text-xs font-bold text-danger">{formatMoney(balance, currency)}</td>
                      <td>
                        <Badge tone={balance > 0 ? 'warning' : 'success'}>
                          {balance > 0 ? 'En cours' : 'Soldée'}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex justify-end">
                          {canManage && balance > 0 ? (
                            <button
                              type="button"
                              onClick={() => setRepayTarget(advance)}
                              className="btn-icon hover:border-success hover:text-success"
                              title="Enregistrer un remboursement"
                            >
                              <FiRefreshCw className="h-3.5 w-3.5" />
                            </button>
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
      </div>

      {canManage && <AdvanceFormModal open={formOpen} onClose={() => setFormOpen(false)} />}
      <RepayAdvanceModal open={Boolean(repayTarget)} onClose={() => setRepayTarget(null)} advance={repayTarget} />
    </div>
  )
}
