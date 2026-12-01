import { useMemo, useState } from 'react'
import {
  FiAlertTriangle,
  FiArrowRight,
  FiBell,
  FiCalendar,
  FiCheckCircle,
  FiCreditCard,
  FiFileText,
  FiTool,
} from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { useData } from '../../../app/DataProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import Tabs from '../../../components/ui/Tabs'
import { Badge } from '../../../components/ui/StatusBadge'
import { getNotifications } from '../../../lib/domain'
import { formatDate, formatNumber } from '../../../lib/format'

const categoryLabels: Record<string, string> = {
  all: 'Toutes',
  payment: 'Paiements',
  document: 'Documents',
  breakdown: 'Pannes',
  maintenance: 'Entretiens',
  contract: 'Contrats',
}

const categoryIcons = {
  payment: FiCreditCard,
  document: FiFileText,
  breakdown: FiTool,
  maintenance: FiCalendar,
  contract: FiCalendar,
}

const toneStyles = {
  danger: 'border-danger/30 bg-danger/5',
  warning: 'border-warning/30 bg-warning/5',
  info: 'border-info/30 bg-info/5',
}

export default function NotificationsPage() {
  const { db, currentUser } = useData()
  const [filter, setFilter] = useState('all')
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())

  const alertScope =
    currentUser?.role === 'Chauffeur' ? currentUser.driverId ?? '__no_driver__' : undefined
  const alerts = useMemo(() => getNotifications(db, alertScope), [db, alertScope])
  const unread = alerts.filter((alert) => !readIds.has(alert.id))
  const danger = alerts.filter((alert) => alert.tone === 'danger').length
  const warning = alerts.filter((alert) => alert.tone === 'warning').length

  const filtered = useMemo(
    () => (filter === 'all' ? alerts : alerts.filter((alert) => alert.category === filter)),
    [alerts, filter],
  )

  const markRead = (id: string) => {
    setReadIds((current) => new Set(current).add(id))
  }

  const markAllRead = () => {
    setReadIds(new Set(alerts.map((alert) => alert.id)))
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Pilotage"
        title="Notifications"
        subtitle="Alertes de paiement, documents, pannes, entretiens et contrats."
        actions={
          unread.length > 0 ? (
            <button type="button" onClick={markAllRead} className="btn-ghost-root">
              <FiCheckCircle className="h-4 w-4" />
              Tout marquer comme lu
            </button>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Alertes actives" value={formatNumber(alerts.length)} icon={FiBell} hint="Toutes catégories" tone="primary" />
        <StatCard label="Non lues" value={formatNumber(unread.length)} icon={FiAlertTriangle} hint="À consulter" tone="warning" />
        <StatCard label="Critiques" value={formatNumber(danger)} icon={FiAlertTriangle} hint="Retards et documents expirés" tone="danger" />
        <StatCard label="Avertissements" value={formatNumber(warning)} icon={FiBell} hint="Échéances proches" tone="info" />
      </div>

      <div className="card-root">
        <div className="border-b border-stroke/70 p-4 dark:border-[#2C303B]">
          <Tabs
            value={filter}
            onChange={setFilter}
            items={Object.entries(categoryLabels).map(([key, label]) => ({
              key,
              label,
              count:
                key === 'all'
                  ? alerts.length
                  : alerts.filter((alert) => alert.category === key).length,
            }))}
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucune notification"
            description="Les alertes apparaîtront ici lorsqu’une action sera nécessaire."
          />
        ) : (
          <div className="divide-y divide-stroke/70 dark:divide-[#2C303B]">
            {filtered.map((alert) => {
              const Icon = categoryIcons[alert.category]
              const isRead = readIds.has(alert.id)
              return (
                <div
                  key={alert.id}
                  className={`flex flex-col gap-3 border-l-2 p-4 transition-opacity sm:flex-row sm:items-center ${
                    toneStyles[alert.tone]
                  } ${isRead ? 'opacity-50' : ''}`}
                >
                  <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-white text-current dark:bg-[#242A36]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-dark dark:text-white">{alert.title}</p>
                      <Badge tone="neutral">{categoryLabels[alert.category]}</Badge>
                      {!isRead && <Badge tone="primary">Nouveau</Badge>}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">{alert.message}</p>
                    <p className="mt-1 text-[11px] text-body dark:text-body-dark">{formatDate(alert.date)}</p>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    {!isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(alert.id)}
                        className="btn-ghost-root px-3 py-2 text-xs"
                      >
                        Marquer lu
                      </button>
                    )}
                    <Link to={alert.link} className="btn-primary-root px-3 py-2 text-xs">
                      Ouvrir
                      <FiArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
