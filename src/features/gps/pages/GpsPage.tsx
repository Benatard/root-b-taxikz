import { useEffect, useMemo, useState } from 'react'
import {
  FiActivity,
  FiClock,
  FiDatabase,
  FiDownload,
  FiMapPin,
  FiNavigation,
  FiTruck,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { Badge } from '../../../components/ui/StatusBadge'
import Tabs from '../../../components/ui/Tabs'
import { downloadCsv } from '../../../lib/csv'
import {
  driverName,
  getDriver,
  getVehicle,
  getVehicleAssignment,
  localDayKey,
  vehicleLabel,
} from '../../../lib/domain'
import { addDaysISO, formatDate, formatDateTime, formatNumber, todayISO } from '../../../lib/format'
import {
  filterGpsPositions,
  gpsStatus,
  gpsStatusLabels,
  gpsSummary,
  latestGpsPositions,
} from '../../../lib/gps'
import type { GpsStatus } from '../../../lib/gps'
import type { GpsPosition, ID } from '../../../types'
import GpsMap from '../components/GpsMap'
import type { GpsMapMarker } from '../components/GpsMap'

const statusTones: Record<GpsStatus, 'success' | 'warning' | 'neutral' | 'danger'> = {
  online: 'success',
  recent: 'warning',
  offline: 'danger',
  unknown: 'neutral',
}

function formatDuration(ms: number): string {
  if (!ms) return '—'
  const hours = Math.floor(ms / 3_600_000)
  const minutes = Math.round((ms % 3_600_000) / 60_000)
  if (hours > 0) return `${hours} h ${minutes} min`
  return `${minutes} min`
}

function formatDistance(meters: number): string {
  return `${(meters / 1000).toFixed(1)} km`
}

interface ReportGroup {
  key: string
  day: string
  vehicleId: ID
  summary: ReturnType<typeof gpsSummary>
}

export default function GpsPage() {
  const { db } = useData()
  const { notify } = useToast()
  const [tab, setTab] = useState('live')
  const [focusId, setFocusId] = useState('')
  const [reportVehicleId, setReportVehicleId] = useState('')
  const [from, setFrom] = useState(addDaysISO(todayISO(), -7))
  const [to, setTo] = useState(todayISO())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const latest = useMemo(() => latestGpsPositions(db), [db])

  const stats = useMemo(() => {
    const positions = [...latest.values()]
    return {
      tracked: latest.size,
      online: positions.filter((position) => gpsStatus(position, now) === 'online').length,
      recorded: db.gpsPositions.length,
      lastAt: positions.reduce(
        (last, position) => (position.recordedAt > last ? position.recordedAt : last),
        '',
      ),
    }
  }, [db.gpsPositions, latest, now])

  const rows = useMemo(() => {
    return db.vehicles
      .filter((vehicle) => vehicle.status !== 'sold')
      .map((vehicle) => {
        const position = latest.get(vehicle.id)
        const assignment = getVehicleAssignment(db, vehicle.id)
        const driver = assignment ? getDriver(db, assignment.driverId) : undefined
        return {
          vehicle,
          position,
          driver,
          status: gpsStatus(position, now),
        }
      })
      .sort((a, b) => {
        const onlineDiff = Number(b.status === 'online') - Number(a.status === 'online')
        if (onlineDiff !== 0) return onlineDiff
        return a.vehicle.code.localeCompare(b.vehicle.code)
      })
  }, [db, latest, now])

  const markers = useMemo<GpsMapMarker[]>(() => {
    return rows
      .filter((row) => row.position)
      .map((row) => ({
        id: row.vehicle.id,
        latitude: row.position?.latitude ?? 0,
        longitude: row.position?.longitude ?? 0,
        title: vehicleLabel(row.vehicle),
        subtitle: `${row.driver ? driverName(row.driver) : 'Sans chauffeur'} · ${formatDateTime(row.position?.recordedAt ?? '')}`,
        online: row.status === 'online',
      }))
  }, [rows])

  const reportPositions = useMemo(
    () => filterGpsPositions(db, reportVehicleId, from, to),
    [db, reportVehicleId, from, to],
  )

  const reportSummary = useMemo(() => gpsSummary(reportPositions), [reportPositions])

  const groups = useMemo<ReportGroup[]>(() => {
    const byDay = new Map<string, GpsPosition[]>()
    for (const position of reportPositions) {
      const key = `${position.vehicleId}|${localDayKey(position.recordedAt)}`
      const list = byDay.get(key) ?? []
      list.push(position)
      byDay.set(key, list)
    }
    return [...byDay.entries()]
      .map(([key, positions]) => {
        const [vehicleId, day] = key.split('|')
        return { key, day, vehicleId, summary: gpsSummary(positions) }
      })
      .sort((a, b) => b.day.localeCompare(a.day))
  }, [reportPositions])

  const exportReports = () => {
    if (groups.length === 0) {
      notify('Aucune position à exporter sur cette période.', 'warning')
      return
    }
    downloadCsv(
      `gps-${from}-${to}.csv`,
      groups.map((group) => {
        const vehicle = getVehicle(db, group.vehicleId)
        return {
          Véhicule: vehicle ? vehicleLabel(vehicle) : group.vehicleId,
          Immatriculation: vehicle?.plate ?? '',
          Date: group.day,
          Positions: group.summary.count,
          'Distance (m)': Math.round(group.summary.distanceMeters),
          'Vitesse max (km/h)': Math.round(group.summary.maxSpeed),
          'Vitesse moyenne (km/h)': Math.round(group.summary.averageSpeed),
          'Premier point': group.summary.firstAt,
          'Dernier point': group.summary.lastAt,
        }
      }),
    )
    notify('Export GPS généré.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Exploitation"
        title="Suivi GPS"
        subtitle="Carte live des véhicules, dernières positions connues et rapports de trajets."
        actions={
          <button type="button" onClick={exportReports} className="btn-ghost-root">
            <FiDownload className="h-4 w-4" />
            Exporter les rapports
          </button>
        }
      />

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Véhicules suivis"
          value={formatNumber(stats.tracked)}
          icon={FiTruck}
          hint="Ayant déjà envoyé une position"
        />
        <StatCard
          label="En ligne"
          value={formatNumber(stats.online)}
          icon={FiActivity}
          hint="Position reçue il y a moins de 5 min"
          tone="success"
        />
        <StatCard
          label="Positions enregistrées"
          value={formatNumber(stats.recorded)}
          icon={FiDatabase}
          hint="Historique conservé"
          tone="info"
        />
        <StatCard
          label="Dernière remontée"
          value={stats.lastAt ? formatDateTime(stats.lastAt) : '—'}
          icon={FiClock}
          hint="Tous véhicules confondus"
          tone="warning"
        />
      </div>

      <div className="card-root">
        <div className="px-4 pt-2">
          <Tabs
            items={[
              { key: 'live', label: 'Carte live', count: rows.length },
              { key: 'reports', label: 'Rapports GPS', count: groups.length },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>

        {tab === 'live' ? (
          <div className="grid grid-cols-1 gap-6 p-4 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
            <div className="overflow-hidden border border-stroke/70 dark:border-[#353E4D]">
              {markers.length === 0 ? (
                <EmptyState
                  icon={FiMapPin}
                  title="Aucune position disponible"
                  description="Les positions apparaîtront dès qu'un chauffeur activera le partage GPS depuis son espace."
                />
              ) : (
                <GpsMap markers={markers} focusId={focusId} onMarkerClick={setFocusId} />
              )}
            </div>

            <div className="border border-stroke/70 dark:border-[#353E4D]">
              <div className="flex items-center justify-between border-b border-stroke/70 p-4 dark:border-[#353E4D]">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                  Dernières positions
                </h2>
                <Badge tone="success">{stats.online} en ligne</Badge>
              </div>
              <div className="max-h-[460px] divide-y divide-stroke/70 overflow-y-auto dark:divide-[#353E4D]">
                {rows.length === 0 ? (
                  <EmptyState icon={FiTruck} title="Aucun véhicule dans le parc" />
                ) : (
                  rows.map((row) => {
                    const active = row.vehicle.id === focusId
                    return (
                      <button
                        key={row.vehicle.id}
                        type="button"
                        onClick={() => setFocusId(row.vehicle.id)}
                        className={`block w-full p-4 text-left transition-colors ${
                          active ? 'bg-primary/5' : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-dark dark:text-white">
                              {vehicleLabel(row.vehicle)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-body dark:text-body-dark">
                              {row.driver ? driverName(row.driver) : 'Sans chauffeur'} ·{' '}
                              {row.vehicle.plate}
                            </p>
                          </div>
                          <Badge tone={statusTones[row.status]}>{gpsStatusLabels[row.status]}</Badge>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-body dark:text-body-dark">
                          <span className="inline-flex items-center gap-1">
                            <FiClock className="h-3 w-3" />
                            {row.position ? formatDateTime(row.position.recordedAt) : 'Jamais suivi'}
                          </span>
                          {row.position && (
                            <span className="inline-flex items-center gap-1">
                              <FiNavigation className="h-3 w-3" />
                              {Math.round(row.position.speed)} km/h
                            </span>
                          )}
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4">
            <div className="mb-6 grid grid-cols-1 gap-3 border border-stroke/70 p-4 dark:border-[#353E4D] sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                  Véhicule
                </label>
                <select
                  value={reportVehicleId}
                  onChange={(event) => setReportVehicleId(event.target.value)}
                  className="input-root"
                >
                  <option value="">Tous les véhicules</option>
                  {db.vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicleLabel(vehicle)} — {vehicle.plate}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                  Du
                </label>
                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  className="input-root"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                  Au
                </label>
                <input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  className="input-root"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFrom(todayISO())
                    setTo(todayISO())
                  }}
                  className="btn-ghost-root flex-1 justify-center"
                >
                  Aujourd'hui
                </button>
                <button type="button" onClick={exportReports} className="btn-primary-root flex-1 justify-center">
                  <FiDownload className="h-4 w-4" />
                  CSV
                </button>
              </div>
            </div>

            <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Distance parcourue"
                value={formatDistance(reportSummary.distanceMeters)}
                icon={FiNavigation}
                hint="Estimation par positions GPS"
                tone="primary"
              />
              <StatCard
                label="Vitesse maximale"
                value={`${formatNumber(Math.round(reportSummary.maxSpeed))} km/h`}
                icon={FiActivity}
                hint="Sur la période sélectionnée"
                tone="danger"
              />
              <StatCard
                label="Durée suivie"
                value={formatDuration(reportSummary.movingMs)}
                icon={FiClock}
                hint="Temps entre positions"
                tone="warning"
              />
              <StatCard
                label="Positions"
                value={formatNumber(reportSummary.count)}
                icon={FiDatabase}
                hint={`${groups.length} journée(s) de suivi`}
                tone="info"
              />
            </div>

            {groups.length === 0 ? (
              <EmptyState
                icon={FiMapPin}
                title="Aucun trajet sur cette période"
                description="Ajustez les dates ou le véhicule pour afficher les positions enregistrées."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-root">
                  <thead>
                    <tr>
                      <th>Véhicule</th>
                      <th>Jour</th>
                      <th className="text-right">Positions</th>
                      <th className="text-right">Distance</th>
                      <th className="text-right">Vitesse max</th>
                      <th className="text-right">Vitesse moyenne</th>
                      <th>Premier point</th>
                      <th>Dernier point</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group) => {
                      const vehicle = getVehicle(db, group.vehicleId)
                      return (
                        <tr key={group.key}>
                          <td>
                            <p className="font-semibold text-dark dark:text-white">
                              {vehicle ? vehicleLabel(vehicle) : '—'}
                            </p>
                            <p className="text-[11px] text-body dark:text-body-dark">
                              {vehicle?.plate ?? ''}
                            </p>
                          </td>
                          <td className="text-xs font-semibold">{formatDate(group.day)}</td>
                          <td className="text-right text-xs">{formatNumber(group.summary.count)}</td>
                          <td className="text-right text-xs">{formatDistance(group.summary.distanceMeters)}</td>
                          <td className="text-right text-xs">
                            {formatNumber(Math.round(group.summary.maxSpeed))} km/h
                          </td>
                          <td className="text-right text-xs">
                            {formatNumber(Math.round(group.summary.averageSpeed))} km/h
                          </td>
                          <td className="text-xs text-body dark:text-body-dark">
                            {formatDateTime(group.summary.firstAt)}
                          </td>
                          <td className="text-xs text-body dark:text-body-dark">
                            {formatDateTime(group.summary.lastAt)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
