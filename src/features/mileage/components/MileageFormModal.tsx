import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { driverName, getVehicleAssignment, vehicleLabel } from '../../../lib/domain'
import { formatNumber, todayISO } from '../../../lib/format'

interface MileageFormModalProps {
  open: boolean
  onClose: () => void
}

interface FormState {
  vehicleId: string
  driverId: string
  date: string
  mileage: string
  note: string
}

const emptyForm: FormState = {
  vehicleId: '',
  driverId: '',
  date: todayISO(),
  mileage: '',
  note: '',
}

export default function MileageFormModal({ open, onClose }: MileageFormModalProps) {
  const { db, addMileage } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (open) setForm({ ...emptyForm, date: todayISO() })
  }, [open])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onVehicleChange = (vehicleId: string) => {
    const assignment = getVehicleAssignment(db, vehicleId)
    setForm((current) => ({ ...current, vehicleId, driverId: assignment?.driverId ?? '' }))
  }

  const vehicle = db.vehicles.find((item) => item.id === form.vehicleId)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.vehicleId) return notify('Sélectionnez un véhicule.', 'error')
    const mileage = Number(form.mileage)
    if (!Number.isFinite(mileage) || mileage < 0) {
      return notify('Le kilométrage doit être positif.', 'error')
    }
    try {
      addMileage({
        vehicleId: form.vehicleId,
        driverId: form.driverId,
        date: form.date,
        mileage,
        note: form.note.trim(),
      })
      notify('Le relevé kilométrique a été enregistré.')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Enregistrement impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau relevé kilométrique"
      subtitle="Mettez à jour le compteur du véhicule."
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="mileage-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            Enregistrer le relevé
          </button>
        </>
      }
    >
      <form id="mileage-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Véhicule *</label>
            <select className="input-root" value={form.vehicleId} onChange={(event) => onVehicleChange(event.target.value)}>
              <option value="">Sélectionner un véhicule</option>
              {db.vehicles
                .filter((item) => item.status !== 'sold')
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {vehicleLabel(item)}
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
            <label className="label-root">Date</label>
            <input type="date" className="input-root" value={form.date} onChange={(event) => set('date', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Nouveau kilométrage *</label>
            <input type="number" className="input-root" value={form.mileage} onChange={(event) => set('mileage', event.target.value)} />
          </div>
        </div>
        {vehicle && (
          <p className="border border-stroke/70 px-3 py-2 text-xs text-body dark:border-[#2C303B] dark:text-body-dark">
            Dernier relevé : <strong className="text-dark dark:text-white">{formatNumber(vehicle.mileage)} km</strong>
          </p>
        )}
        <div>
          <label className="label-root">Note</label>
          <textarea className="input-root min-h-[70px]" value={form.note} onChange={(event) => set('note', event.target.value)} />
        </div>
      </form>
    </Modal>
  )
}
