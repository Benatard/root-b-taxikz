import type { Database, GpsPosition, GpsSource, ID } from '../types'
import { localDayKey } from './domain'
import { uid } from './ids'

export const GPS_ONLINE_WINDOW_MS = 5 * 60 * 1000
export const GPS_RECENT_WINDOW_MS = 30 * 60 * 1000
export const GPS_HISTORY_INTERVAL_MS = 10 * 60 * 1000
export const GPS_MOVEMENT_THRESHOLD_METERS = 300
export const GPS_MAX_POSITIONS = 8000
export const GPS_MAX_PER_VEHICLE = 1200

export interface GpsPing {
  vehicleId: ID
  driverId: ID
  latitude: number
  longitude: number
  accuracy: number
  speed: number
  heading: number
  recordedAt: string
  source?: GpsSource
}

export interface GpsSummary {
  count: number
  distanceMeters: number
  maxSpeed: number
  averageSpeed: number
  movingMs: number
  firstAt: string
  lastAt: string
}

export function sortGpsPositions(points: GpsPosition[]): GpsPosition[] {
  return [...points].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
}

export function latestGpsPosition(db: Database, vehicleId: ID): GpsPosition | undefined {
  let latest: GpsPosition | undefined
  for (const position of db.gpsPositions) {
    if (position.vehicleId !== vehicleId) continue
    if (!latest || position.recordedAt > latest.recordedAt) latest = position
  }
  return latest
}

export function latestGpsPositions(db: Database): Map<ID, GpsPosition> {
  const latest = new Map<ID, GpsPosition>()
  for (const position of db.gpsPositions) {
    const current = latest.get(position.vehicleId)
    if (!current || position.recordedAt > current.recordedAt) {
      latest.set(position.vehicleId, position)
    }
  }
  return latest
}

export function gpsAgeMs(position: GpsPosition, now = Date.now()): number {
  const recorded = new Date(position.recordedAt).getTime()
  if (!Number.isFinite(recorded)) return Number.POSITIVE_INFINITY
  return Math.max(0, now - recorded)
}

export type GpsStatus = 'online' | 'recent' | 'offline' | 'unknown'

export function gpsStatus(position: GpsPosition | undefined, now = Date.now()): GpsStatus {
  if (!position) return 'unknown'
  const age = gpsAgeMs(position, now)
  if (age <= GPS_ONLINE_WINDOW_MS) return 'online'
  if (age <= GPS_RECENT_WINDOW_MS) return 'recent'
  return 'offline'
}

export const gpsStatusLabels: Record<GpsStatus, string> = {
  online: 'En ligne',
  recent: 'Récent',
  offline: 'Hors ligne',
  unknown: 'Jamais suivi',
}

export function haversineMeters(
  fromLatitude: number,
  fromLongitude: number,
  toLatitude: number,
  toLongitude: number,
): number {
  const earthRadius = 6_371_000
  const toRadians = (value: number) => (value * Math.PI) / 180
  const dLat = toRadians(toLatitude - fromLatitude)
  const dLng = toRadians(toLongitude - fromLongitude)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(fromLatitude)) *
      Math.cos(toRadians(toLatitude)) *
      Math.sin(dLng / 2) ** 2
  return 2 * earthRadius * Math.asin(Math.sqrt(a))
}

export function gpsSummary(points: GpsPosition[]): GpsSummary {
  const ordered = sortGpsPositions(points)
  let distanceMeters = 0
  let maxSpeed = 0
  let speedTotal = 0
  let speedCount = 0
  let movingMs = 0

  for (let index = 0; index < ordered.length; index += 1) {
    const point = ordered[index]
    if (point.speed > 0) {
      maxSpeed = Math.max(maxSpeed, point.speed)
      speedTotal += point.speed
      speedCount += 1
    }

    const previous = ordered[index - 1]
    if (!previous) continue
    const gap = new Date(point.recordedAt).getTime() - new Date(previous.recordedAt).getTime()
    const segment = haversineMeters(
      previous.latitude,
      previous.longitude,
      point.latitude,
      point.longitude,
    )
    if (Number.isFinite(segment)) distanceMeters += segment
    if (gap > 0 && gap <= 10 * 60 * 1000) movingMs += gap
  }

  return {
    count: ordered.length,
    distanceMeters,
    maxSpeed,
    averageSpeed: speedCount ? speedTotal / speedCount : 0,
    movingMs,
    firstAt: ordered[0]?.recordedAt ?? '',
    lastAt: ordered[ordered.length - 1]?.recordedAt ?? '',
  }
}

export function filterGpsPositions(
  db: Database,
  vehicleId: ID,
  fromDate: string,
  toDate: string,
): GpsPosition[] {
  const start = fromDate || '0000-01-01'
  const end = toDate || '9999-12-31'
  return sortGpsPositions(
    db.gpsPositions.filter((position) => {
      if (vehicleId && position.vehicleId !== vehicleId) return false
      const day = localDayKey(position.recordedAt)
      return day >= start && day <= end
    }),
  )
}

function trimGpsPositions(database: Database): void {
  const byVehicle = new Map<ID, GpsPosition[]>()
  for (const position of database.gpsPositions) {
    const list = byVehicle.get(position.vehicleId) ?? []
    list.push(position)
    byVehicle.set(position.vehicleId, list)
  }

  const removeIds = new Set<ID>()
  for (const positions of byVehicle.values()) {
    if (positions.length <= GPS_MAX_PER_VEHICLE) continue
    positions
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
      .slice(0, positions.length - GPS_MAX_PER_VEHICLE)
      .forEach((position) => removeIds.add(position.id))
  }

  if (database.gpsPositions.length - removeIds.size > GPS_MAX_POSITIONS) {
    const keep = new Set(
      [...database.gpsPositions]
        .filter((position) => !removeIds.has(position.id))
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
        .slice(-GPS_MAX_POSITIONS)
        .map((position) => position.id),
    )
    database.gpsPositions = database.gpsPositions.filter((position) => keep.has(position.id))
    return
  }

  if (removeIds.size > 0) {
    database.gpsPositions = database.gpsPositions.filter((position) => !removeIds.has(position.id))
  }
}

export function appendGpsPing(database: Database, ping: GpsPing): GpsPosition {
  const recordedAt = ping.recordedAt || new Date().toISOString()
  const source = ping.source ?? 'smartphone'
  const last = latestGpsPosition(database, ping.vehicleId)
  const now = new Date(recordedAt).getTime()
  const lastTime = last ? new Date(last.recordedAt).getTime() : 0
  const moved =
    last && Number.isFinite(lastTime)
      ? haversineMeters(last.latitude, last.longitude, ping.latitude, ping.longitude)
      : 0
  const shouldAppend =
    !last ||
    !Number.isFinite(lastTime) ||
    now - lastTime >= GPS_HISTORY_INTERVAL_MS ||
    moved >= GPS_MOVEMENT_THRESHOLD_METERS

  if (last && !shouldAppend) {
    const updated: GpsPosition = {
      ...last,
      driverId: ping.driverId,
      latitude: ping.latitude,
      longitude: ping.longitude,
      accuracy: ping.accuracy,
      speed: ping.speed,
      heading: ping.heading,
      recordedAt,
      source,
    }
    database.gpsPositions = database.gpsPositions.map((position) =>
      position.id === last.id ? updated : position,
    )
    trimGpsPositions(database)
    return updated
  }

  const created: GpsPosition = {
    id: uid('gps'),
    vehicleId: ping.vehicleId,
    driverId: ping.driverId,
    latitude: ping.latitude,
    longitude: ping.longitude,
    accuracy: ping.accuracy,
    speed: ping.speed,
    heading: ping.heading,
    recordedAt,
    source,
  }
  database.gpsPositions.push(created)
  trimGpsPositions(database)
  return created
}
