import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { vehicleLabel } from '../../../lib/domain'
import { addDaysISO, todayISO } from '../../../lib/format'
import type { MaintenanceType } from '../../../types'

interface MaintenanceFormModalProps {
  open: boolean
  onClose: () => void
}

interface FormState {
  vehicleId: string
  type: MaintenanceType
  title: string
  dueMileage: string
  dueDate: string
  notes: string
}

const emptyForm: FormState = {
  vehicleId: '',
  type: 'oil',
  title: '',
  dueMileage: '',
  dueDate: addDaysISO(todayISO(), 30),
  notes: '',
}

export default function MaintenanceFormModal({ open, onClose }: MaintenanceFormModalProps) {
  const { db, addMaintenanceTask } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (open) {
      setForm({ ...emptyForm, dueDate: addDaysISO(todayISO(), 30) })
    }
  }, [open])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.vehicleId) return notify('Sélectionnez un véhicule.', 'error')
    if (!form.title.trim()) return notify('Le libellé de l’entretien est obligatoire.', 'error')
    try {
      addMaintenanceTask({
        vehicleId: form.vehicleId,
        type: form.type,
        title: form.title.trim(),
        dueMileage: Number(form.dueMileage) || 0,
        dueDate: form.dueDate,
        notes: form.notes.trim(),
      })
      notify('L’entretien a été programmé.')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Programmation impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Programmer un entretien"
      subtitle="Vidange, pneus, contrôle technique ou entretien général."
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="maintenance-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            Programmer
          </button>
        </>
      }
    >
      <form id="maintenance-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Véhicule *</label>
            <select className="input-root" value={form.vehicleId} onChange={(event) => set('vehicleId', event.target.value)}>
              <option value="">Sélectionner un véhicule</option>
              {db.vehicles
                .filter((vehicle) => vehicle.status !== 'sold')
                .map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicleLabel(vehicle)}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="label-root">Type</label>
            <select className="input-root" value={form.type} onChange={(event) => set('type', event.target.value as MaintenanceType)}>
              <option value="oil">Vidange</option>
              <option value="tires">Pneus</option>
              <option value="technical">Contrôle technique</option>
              <option value="service">Entretien général</option>
              <option value="other">Autre</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Libellé *</label>
            <input className="input-root" value={form.title} onChange={(event) => set('title', event.target.value)} placeholder="Vidange moteur 5 000 km..." />
          </div>
          <div>
            <label className="label-root">Kilométrage cible</label>
            <input type="number" className="input-root" value={form.dueMileage} onChange={(event) => set('dueMileage', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Date cible</label>
            <input type="date" className="input-root" value={form.dueDate} onChange={(event) => set('dueDate', event.target.value)} />
          </div>
        </div>
        <div>
          <label className="label-root">Notes</label>
          <textarea className="input-root min-h-[70px]" value={form.notes} onChange={(event) => set('notes', event.target.value)} />
        </div>
      </form>
    </Modal>
  )
}
