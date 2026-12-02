import { useEffect, useRef } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export interface GpsMapMarker {
  id: string
  latitude: number
  longitude: number
  title: string
  subtitle: string
  online: boolean
}

interface GpsMapProps {
  markers: GpsMapMarker[]
  focusId?: string
  height?: number
  onMarkerClick?: (id: string) => void
}

const DEFAULT_CENTER: [number, number] = [-10.7167, 25.4667]

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
}

export default function GpsMap({ markers, focusId, height = 460, onMarkerClick }: GpsMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const onMarkerClickRef = useRef(onMarkerClick)

  useEffect(() => {
    onMarkerClickRef.current = onMarkerClick
  }, [onMarkerClick])

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, { center: DEFAULT_CENTER, zoom: 12 })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    const timer = window.setTimeout(() => map.invalidateSize(), 150)
    return () => {
      window.clearTimeout(timer)
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return
    layer.clearLayers()

    const valid = markers.filter(
      (marker) =>
        Number.isFinite(marker.latitude) &&
        Number.isFinite(marker.longitude) &&
        (marker.latitude !== 0 || marker.longitude !== 0),
    )

    for (const marker of valid) {
      const icon = L.divIcon({
        className: 'gps-marker-wrap',
        html: `<span class="gps-marker ${marker.online ? 'gps-marker--online' : 'gps-marker--offline'}"><span class="gps-marker__pulse"></span><span class="gps-marker__dot"></span></span>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      })
      const leafletMarker = L.marker([marker.latitude, marker.longitude], {
        icon,
        title: marker.title,
      }).addTo(layer)
      leafletMarker.bindTooltip(
        `<strong>${escapeHtml(marker.title)}</strong><br/>${escapeHtml(marker.subtitle)}`,
        { direction: 'top', offset: [0, -12] },
      )
      leafletMarker.on('click', () => onMarkerClickRef.current?.(marker.id))
    }

    const focus = valid.find((marker) => marker.id === focusId)
    if (focus) {
      map.setView([focus.latitude, focus.longitude], 15, { animate: true })
    } else if (valid.length === 1) {
      map.setView([valid[0].latitude, valid[0].longitude], 14, { animate: true })
    } else if (valid.length > 1) {
      const bounds = L.latLngBounds(valid.map((marker) => [marker.latitude, marker.longitude]))
      map.fitBounds(bounds.pad(0.2), { maxZoom: 14 })
    }
  }, [markers, focusId])

  return <div ref={containerRef} style={{ height }} className="gps-map-root" />
}
