import { useEffect, useRef, useState } from 'react'
import { FiAlertCircle, FiClock, FiMapPin, FiNavigation, FiSquare } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import { Badge } from '../../../components/ui/StatusBadge'
import { formatDateTime } from '../../../lib/format'
import {
  appendGpsPing,
  gpsStatus,
  gpsStatusLabels,
  latestGpsPosition,
} from '../../../lib/gps'
import { can } from '../../../lib/permissions'
import type { ID } from '../../../types'

const SEND_INTERVAL_MS = 60_000

interface DriverGpsShareCardProps {
  vehicleId: ID
  driverId: ID
}

function geolocationErrorMessage(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return "L'accès à la position a été refusé. Autorisez la localisation dans votre navigateur."
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return 'Position indisponible. Vérifiez le GPS de votre téléphone.'
  }
  return 'La localisation a expiré. Réessayez dans un endroit dégagé.'
}

export default function DriverGpsShareCard({ vehicleId, driverId }: DriverGpsShareCardProps) {
  const { db, updateDb, currentUser } = useData()
  const { notify } = useToast()
  const [sharing, setSharing] = useState(false)
  const [current, setCurrent] = useState<GeolocationPosition | null>(null)
  const [lastSent, setLastSent] = useState('')
  const [error, setError] = useState('')
  const lastSentRef = useRef(0)

  const latest = latestGpsPosition(db, vehicleId)
  const status = gpsStatus(latest)
  const canShare = currentUser ? can(currentUser.role, 'gps.share') : false

  useEffect(() => {
    if (!sharing) return
    if (!navigator.geolocation) {
      setError("Votre navigateur ne prend pas en charge la géolocalisation.")
      setSharing(false)
      return
    }

    lastSentRef.current = 0
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setCurrent(position)
        setError('')
        const now = Date.now()
        if (now - lastSentRef.current < SEND_INTERVAL_MS) return
        lastSentRef.current = now
        const { latitude, longitude, accuracy, speed, heading } = position.coords
        const recordedAt = new Date().toISOString()
        updateDb((draft) => {
          appendGpsPing(draft, {
            vehicleId,
            driverId,
            latitude,
            longitude,
            accuracy: accuracy ?? 0,
            speed: speed ?? 0,
            heading: heading ?? 0,
            recordedAt,
            source: 'smartphone',
          })
        })
        setLastSent(recordedAt)
      },
      (geoError) => {
        setError(geolocationErrorMessage(geoError))
        if (geoError.code === geoError.PERMISSION_DENIED) setSharing(false)
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [sharing, updateDb, vehicleId, driverId])

  if (!canShare) return null

  const toggle = () => {
    if (sharing) {
      setSharing(false)
      notify('Partage GPS arrêté.')
      return
    }
    setError('')
    setSharing(true)
    notify('Partage GPS activé. Gardez cette page ouverte.')
  }

  return (
    <div className="card-root mb-6 p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center bg-primary/10 text-primary">
            <FiNavigation className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-dark dark:text-white">Partage GPS</h2>
              <Badge tone={status === 'online' ? 'success' : status === 'recent' ? 'warning' : 'neutral'}>
                {gpsStatusLabels[status]}
              </Badge>
            </div>
            <p className="mt-1 max-w-xl text-xs text-body dark:text-body-dark">
              Partagez la position de votre véhicule pendant vos trajets. Le suivi s'arrête si vous
              fermez cette page.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggle}
          className={sharing ? 'btn-ghost-root' : 'btn-primary-root'}
        >
          {sharing ? <FiSquare className="h-4 w-4" /> : <FiMapPin className="h-4 w-4" />}
          {sharing ? 'Arrêter le partage' : 'Partager ma position'}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
        <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Dernière remontée
          </p>
          <p className="mt-1 flex items-center gap-1.5 font-bold text-dark dark:text-white">
            <FiClock className="h-3.5 w-3.5" />
            {lastSent ? formatDateTime(lastSent) : latest ? formatDateTime(latest.recordedAt) : '—'}
          </p>
        </div>
        <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Position actuelle
          </p>
          <p className="mt-1 font-bold text-dark dark:text-white">
            {current
              ? `${current.coords.latitude.toFixed(5)}, ${current.coords.longitude.toFixed(5)}`
              : '—'}
          </p>
        </div>
        <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Précision
          </p>
          <p className="mt-1 font-bold text-dark dark:text-white">
            {current ? `± ${Math.round(current.coords.accuracy)} m` : '—'}
          </p>
        </div>
      </div>

      {error && (
        <p className="mt-3 flex items-center gap-2 border border-danger/30 bg-danger/5 p-3 text-xs font-semibold text-danger">
          <FiAlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}
