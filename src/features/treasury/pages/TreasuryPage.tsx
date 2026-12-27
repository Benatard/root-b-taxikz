import { useMemo, useState } from 'react'
import {
  FiCalendar,
  FiDollarSign,
  FiDownload,
  FiLock,
  FiPlus,
  FiSearch,
  FiTrendingDown,
  FiTrendingUp,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import ShowMore from '../../../components/ui/ShowMore'
import { usePaged } from '../../../hooks/usePaged'
import StatCard from '../../../components/ui/StatCard'
import Tabs from '../../../components/ui/Tabs'
import { Badge, MethodBadge } from '../../../components/ui/StatusBadge'
import { downloadCsv } from '../../../lib/csv'
import { getTreasuryBalance, getTreasuryEntries, localDayKey } from '../../../lib/domain'
import { formatDate, formatMoney, todayISO } from '../../../lib/format'
import { can } from '../../../lib/permissions'
import CashSessionFormModal from '../components/CashSessionFormModal'
import TreasuryEntryFormModal from '../components/TreasuryEntryFormModal'

const sourceLabels: Record<string, string> = {
  payment: 'Versement',
  advance: 'Avance',
  expense: 'Dépense',
  manual: 'Manuel',
}

const sourceTones: Record<string, 'primary' | 'success' | 'warning' | 'neutral'> = {
  payment: 'success',
  advance: 'primary',
  expense: 'warning',
  manual: 'neutral',
}

export default function TreasuryPage() {
  const { db, currentUser } = useData()
  const { notify } = useToast()
  const canManage = currentUser ? can(currentUser.role, 'treasury.manage') : false
  const [tab, setTab] = useState('movements')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [entryOpen, setEntryOpen] = useState(false)
  const [cashOpen, setCashOpen] = useState(false)

  const currency = db.company.currency
  const today = localDayKey(new Date())

  const entries = useMemo(() => getTreasuryEntries(db), [db])

  const stats = useMemo(() => {
    const totalIn = entries.filter((entry) => entry.type === 'in').reduce((total, entry) => total + entry.amount, 0)
    const totalOut = entries.filter((entry) => entry.type === 'out').reduce((total, entry) => total + entry.amount, 0)
    const todayNet = entries
      .filter((entry) => localDayKey(entry.date) === today)
      .reduce((total, entry) => total + (entry.type === 'in' ? entry.amount : -entry.amount), 0)
    return { totalIn, totalOut, todayNet, balance: getTreasuryBalance(db) }
  }, [db, entries, today])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return entries.filter((entry) => {
      const haystack = [entry.category, entry.description, entry.reference]
        .join(' ')
        .toLowerCase()
      if (term && !haystack.includes(term)) return false
      if (typeFilter !== 'all' && entry.type !== typeFilter) return false
      if (fromDate && localDayKey(entry.date) < fromDate) return false
      if (toDate && localDayKey(entry.date) > toDate) return false
      return true
    })
  }, [entries, search, typeFilter, fromDate, toDate])
  const paged = usePaged(filtered, [search, typeFilter, fromDate, toDate].join('|'))

  const exportCsv = () => {
    if (filtered.length === 0) return notify('Aucun mouvement à exporter.', 'warning')
    downloadCsv(
      `tresorerie-${todayISO()}.csv`,
      filtered.map((entry) => ({
        Date: entry.date,
        Type: entry.type === 'in' ? 'Entrée' : 'Sortie',
        Catégorie: entry.category,
        Description: entry.description,
        Référence: entry.reference,
        Montant: entry.amount,
        Source: sourceLabels[entry.source],
      })),
    )
    notify('Export CSV généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Finances"
        title="Trésorerie"
        subtitle="Entrées, sorties, solde de caisse et clôtures journalières."
        actions={
          <>
            <button type="button" onClick={exportCsv} className="btn-ghost-root">
              <FiDownload className="h-4 w-4" />
              Exporter
            </button>
            {canManage && (
              <>
                <button type="button" onClick={() => setCashOpen(true)} className="btn-ghost-root">
                  <FiLock className="h-4 w-4" />
                  Clôturer la caisse
                </button>
                <button type="button" onClick={() => setEntryOpen(true)} className="btn-primary-root">
                  <FiPlus className="h-4 w-4" />
                  Nouveau mouvement
                </button>
              </>
            )}
          </>
        }
      />

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Solde de trésorerie" value={formatMoney(stats.balance, currency)} icon={FiDollarSign} hint="Toutes sources confondues" tone="primary" />
        <StatCard label="Total entrées" value={formatMoney(stats.totalIn, currency)} icon={FiTrendingUp} hint="Versements, avances, apports" tone="success" />
        <StatCard label="Total sorties" value={formatMoney(stats.totalOut, currency)} icon={FiTrendingDown} hint="Dépenses et avances" tone="danger" />
        <StatCard label="Net du jour" value={formatMoney(stats.todayNet, currency)} icon={FiCalendar} hint="Mouvements du jour" tone="neutral" />
      </div>

      <div className="card-root">
        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#353E4D] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1">
            <Tabs
              value={tab}
              onChange={(key) => {
                setTab(key)
                setTypeFilter('all')
              }}
              items={[
                { key: 'movements', label: 'Mouvements', count: entries.length },
                { key: 'cash', label: 'Clôtures de caisse', count: db.cashSessions.length },
              ]}
            />
          </div>
        </div>

        {tab === 'movements' ? (
          <>
            <div className="grid grid-cols-1 gap-3 border-b border-stroke/70 p-4 dark:border-[#353E4D] lg:grid-cols-[1fr_180px_170px_170px] lg:items-center">
              <div className="relative">
                <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Rechercher un mouvement..."
                  className="input-root pl-9"
                />
              </div>
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="input-root">
                <option value="all">Tous les types</option>
                <option value="in">Entrées</option>
                <option value="out">Sorties</option>
              </select>
              <input type="date" className="input-root" value={fromDate} onChange={(event) => setFromDate(event.target.value)} aria-label="Du" />
              <input type="date" className="input-root" value={toDate} onChange={(event) => setToDate(event.target.value)} aria-label="Au" />
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                title="Aucun mouvement trouvé"
                description="Ajustez les filtres ou enregistrez un mouvement de caisse."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-root">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Catégorie</th>
                      <th>Description</th>
                      <th>Référence</th>
                      <th>Mode</th>
                      <th>Source</th>
                      <th className="text-right">Montant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.visible.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap text-xs">{formatDate(entry.date)}</td>
                        <td className="text-xs font-semibold text-dark dark:text-white">{entry.category}</td>
                        <td className="text-xs text-body dark:text-body-dark">{entry.description}</td>
                        <td className="text-xs text-body dark:text-body-dark">{entry.reference || '—'}</td>
                        <td>
                          <MethodBadge method={entry.method} />
                        </td>
                        <td>
                          <Badge tone={sourceTones[entry.source]}>{sourceLabels[entry.source]}</Badge>
                        </td>
                        <td className={`text-right text-xs font-bold ${entry.type === 'in' ? 'text-success' : 'text-danger'}`}>
                          {entry.type === 'in' ? '+' : '−'} {formatMoney(entry.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <ShowMore shown={paged.visible.length} total={paged.total} onMore={paged.showMore} onAll={paged.showAll} />
          </>
        ) : db.cashSessions.length === 0 ? (
          <EmptyState
            title="Aucune clôture de caisse"
            description="Les clôtures journalières apparaîtront ici."
            action={
              canManage ? (
                <button type="button" onClick={() => setCashOpen(true)} className="btn-primary-root">
                  <FiLock className="h-4 w-4" />
                  Clôturer la caisse
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="text-right">Fond initial</th>
                  <th className="text-right">Théorique</th>
                  <th className="text-right">Réel</th>
                  <th className="text-right">Écart</th>
                  <th>Observation</th>
                </tr>
              </thead>
              <tbody>
                {db.cashSessions.map((session) => (
                  <tr key={session.id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(session.date)}</td>
                    <td className="text-right text-xs">{formatMoney(session.openingAmount, currency)}</td>
                    <td className="text-right text-xs">{formatMoney(session.theoreticalAmount, currency)}</td>
                    <td className="text-right text-xs font-semibold">{formatMoney(session.realAmount, currency)}</td>
                    <td className={`text-right text-xs font-bold ${session.difference === 0 ? 'text-success' : 'text-danger'}`}>
                      {formatMoney(session.difference, currency)}
                    </td>
                    <td className="text-xs text-body dark:text-body-dark">{session.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canManage && <TreasuryEntryFormModal open={entryOpen} onClose={() => setEntryOpen(false)} />}
      {canManage && <CashSessionFormModal open={cashOpen} onClose={() => setCashOpen(false)} />}
    </div>
  )
}
