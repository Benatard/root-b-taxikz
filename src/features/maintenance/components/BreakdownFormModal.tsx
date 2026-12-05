import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiAlertTriangle } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { isTelegramReady } from '../../../services/breakdown-alerts'
import { driverName, getVehicleAssignment, vehicleLabel } from '../../../lib/domain'
import { todayISO } from '../../../lib/format'
import type { BreakdownSeverity } from '../../../types'

interface BreakdownFormModalProps {
  open: boolean
  onClose: () => void
  initialVehicleId?: string
  restrictVehicleId?: string
}

interface FormState {
  vehicleId: string
  driverId: string
  reportedAt: string
  description: string
  severity: BreakdownSeverity
  photo: string
  mileage: string
}

const emptyForm: FormState = {
  vehicleId: '',
  driverId: '',
  reportedAt: todayISO(),
  description: '',
  severity: 'medium',
  photo: '',
  mileage: '0',
}

export default function BreakdownFormModal({
  open,
  onClose,
  initialVehicleId,
  restrictVehicleId,
}: BreakdownFormModalProps) {
  const { db, reportBreakdown } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)
  const telegramAlertEnabled =
    db.company.telegramAlertsEnabled && isTelegramReady(db.company.telegramChatId)

  useEffect(() => {
    if (!open) return
    const defaultVehicle =
      initialVehicleId ?? (restrictVehicleId ? restrictVehicleId : '')
    const vehicle = defaultVehicle
      ? db.vehicles.find((item) => item.id === defaultVehicle)
      : undefined
    const assignment = defaultVehicle ? getVehicleAssignment(db, defaultVehicle) : undefined
    setForm({
      ...emptyForm,
      reportedAt: todayISO(),
      vehicleId: defaultVehicle,
      driverId: assignment?.driverId ?? '',
      mileage: vehicle ? String(vehicle.mileage) : '0',
    })
  }, [open, initialVehicleId, restrictVehicleId, db.vehicles, db.assignments])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onVehicleChange = (vehicleId: string) => {
    const vehicle = db.vehicles.find((item) => item.id === vehicleId)
    const assignment = getVehicleAssignment(db, vehicleId)
    setForm((current) => ({
      ...current,
      vehicleId,
      driverId: assignment?.driverId ?? '',
      mileage: vehicle ? String(vehicle.mileage) : current.mileage,
    }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.vehicleId) return notify('Sélectionnez un véhicule.', 'error')
    if (!form.description.trim()) return notify('Décrivez la panne constatée.', 'error')

    try {
      reportBreakdown({
        vehicleId: form.vehicleId,
        driverId: form.driverId,
        reportedAt: form.reportedAt,
        description: form.description.trim(),
        severity: form.severity,
        photo: form.photo.trim(),
        mileage: Number(form.mileage) || 0,
      })
      notify(
        telegramAlertEnabled
          ? 'La panne a été déclarée. L’alerte Telegram est en cours d’envoi.'
          : 'La panne a été déclarée.',
      )
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Déclaration impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Déclarer une panne"
      subtitle="Signalez un incident véhicule et son niveau de gravité."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="breakdown-form" className="btn-primary-root">
            <FiAlertTriangle className="h-4 w-4" />
            Déclarer la panne
          </button>
        </>
      }
    >
      <form id="breakdown-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Véhicule *</label>
            <select className="input-root" value={form.vehicleId} onChange={(event) => onVehicleChange(event.target.value)}>
              <option value="">Sélectionner un véhicule</option>
              {db.vehicles
                .filter(
                  (vehicle) =>
                    vehicle.status !== 'sold' &&
                    (!restrictVehicleId || vehicle.id === restrictVehicleId),
                )
                .map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicleLabel(vehicle)}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="label-root">Chauffeur</label>
            <select className="input-root" value={form.driverId} onChange={(event) => set('driverId', event.target.value)}>
              <option value="">Aucun chauffeur</option>
              {db.drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>
                  {driverName(driver)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-root">Date de constat</label>
            <input type="date" className="input-root" value={form.reportedAt} onChange={(event) => set('reportedAt', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Gravité</label>
            <select className="input-root" value={form.severity} onChange={(event) => set('severity', event.target.value as BreakdownSeverity)}>
              <option value="low">Faible</option>
              <option value="medium">Moyenne</option>
              <option value="high">Élevée</option>
              <option value="critical">Critique</option>
            </select>
          </div>
          <div>
            <label className="label-root">Kilométrage au moment du constat</label>
            <input type="number" className="input-root" value={form.mileage} onChange={(event) => set('mileage', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Photo (URL)</label>
            <input className="input-root" value={form.photo} onChange={(event) => set('photo', event.target.value)} placeholder="https://..." />
          </div>
        </div>
        <div>
          <label className="label-root">Description *</label>
          <textarea
            className="input-root min-h-[100px]"
            value={form.description}
            onChange={(event) => set('description', event.target.value)}
            placeholder="Bruit moteur, fuite, panne électrique..."
          />
        </div>
        <p className="border border-warning/30 bg-warning/5 p-3 text-xs leading-relaxed text-body dark:text-body-dark">
          Une panne de gravité élevée ou critique place automatiquement le véhicule en maintenance.
          {telegramAlertEnabled &&
            ' Une alerte sera aussi envoyée au groupe Telegram de l’entreprise.'}
        </p>
      </form>
    </Modal>
  )
}
