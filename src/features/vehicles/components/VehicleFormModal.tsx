import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { nextVehicleCode, uid } from '../../../lib/ids'
import { toDateInput, todayISO } from '../../../lib/format'
import type { Vehicle, VehicleStatus } from '../../../types'

interface VehicleFormModalProps {
  open: boolean
  onClose: () => void
  vehicle?: Vehicle | null
}

interface FormState {
  code: string
  brand: string
  model: string
  plate: string
  color: string
  year: string
  chassisNumber: string
  engineNumber: string
  type: string
  seats: string
  acquiredAt: string
  purchasePrice: string
  mileage: string
  photo: string
  status: VehicleStatus
  notes: string
}

const emptyForm: FormState = {
  code: '',
  brand: '',
  model: '',
  plate: '',
  color: '',
  year: String(new Date().getFullYear()),
  chassisNumber: '',
  engineNumber: '',
  type: 'Taxi',
  seats: '5',
  acquiredAt: todayISO(),
  purchasePrice: '0',
  mileage: '0',
  photo: '',
  status: 'available',
  notes: '',
}

export default function VehicleFormModal({ open, onClose, vehicle }: VehicleFormModalProps) {
  const { db, updateDb, recordAudit } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (!open) return
    if (vehicle) {
      setForm({
        code: vehicle.code,
        brand: vehicle.brand,
        model: vehicle.model,
        plate: vehicle.plate,
        color: vehicle.color,
        year: String(vehicle.year),
        chassisNumber: vehicle.chassisNumber,
        engineNumber: vehicle.engineNumber,
        type: vehicle.type,
        seats: String(vehicle.seats),
        acquiredAt: toDateInput(vehicle.acquiredAt),
        purchasePrice: String(vehicle.purchasePrice),
        mileage: String(vehicle.mileage),
        photo: vehicle.photo,
        status: vehicle.status,
        notes: vehicle.notes,
      })
    } else {
      setForm({ ...emptyForm, code: nextVehicleCode(db.vehicles) })
    }
  }, [open, vehicle, db.vehicles])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.brand.trim() || !form.model.trim()) {
      notify('La marque et le modèle sont obligatoires.', 'error')
      return
    }
    if (!form.plate.trim()) {
      notify("L'immatriculation est obligatoire.", 'error')
      return
    }
    const duplicate = db.vehicles.some(
      (item) =>
        item.id !== vehicle?.id &&
        item.plate.replace(/\s/g, '').toLowerCase() === form.plate.replace(/\s/g, '').toLowerCase(),
    )
    if (duplicate) {
      notify('Cette immatriculation est déjà enregistrée.', 'error')
      return
    }

    const payload = {
      code: form.code.trim(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      plate: form.plate.trim().toUpperCase(),
      color: form.color.trim(),
      year: Number(form.year) || new Date().getFullYear(),
      chassisNumber: form.chassisNumber.trim(),
      engineNumber: form.engineNumber.trim(),
      type: form.type.trim(),
      seats: Number(form.seats) || 0,
      acquiredAt: form.acquiredAt,
      purchasePrice: Number(form.purchasePrice) || 0,
      mileage: Number(form.mileage) || 0,
      photo: form.photo.trim(),
      status: form.status,
      notes: form.notes.trim(),
    }

    if (vehicle) {
      updateDb((draft) => {
        const target = draft.vehicles.find((item) => item.id === vehicle.id)
        if (!target) throw new Error('Véhicule introuvable.')
        Object.assign(target, payload)
      })
      recordAudit(
        'Modification véhicule',
        'Véhicule',
        vehicle.id,
        `${vehicle.plate} · ${vehicle.mileage} km`,
        `${payload.plate} · ${payload.mileage} km`,
        'Mise à jour de la fiche véhicule',
      )
      notify('La fiche véhicule a été mise à jour.')
    } else {
      const newVehicle: Vehicle = {
        id: uid('veh'),
        ...payload,
        createdAt: new Date().toISOString(),
      }
      updateDb((draft) => {
        draft.vehicles.unshift(newVehicle)
      })
      recordAudit(
        'Création véhicule',
        'Véhicule',
        newVehicle.id,
        '',
        `${newVehicle.plate} · ${newVehicle.brand} ${newVehicle.model}`,
        'Ajout au parc automobile',
      )
      notify(`Le véhicule ${newVehicle.brand} ${newVehicle.model} a été créé.`)
    }

    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={vehicle ? 'Modifier un véhicule' : 'Nouveau véhicule'}
      subtitle="Identité, immatriculation, kilométrage et statut du véhicule."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="vehicle-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            {vehicle ? 'Enregistrer' : 'Créer le véhicule'}
          </button>
        </>
      }
    >
      <form id="vehicle-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label-root">Code véhicule</label>
            <input className="input-root" value={form.code} onChange={(event) => set('code', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Marque *</label>
            <input className="input-root" value={form.brand} onChange={(event) => set('brand', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Modèle *</label>
            <input className="input-root" value={form.model} onChange={(event) => set('model', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Immatriculation *</label>
            <input className="input-root" value={form.plate} onChange={(event) => set('plate', event.target.value)} placeholder="1234AB/01" />
          </div>
          <div>
            <label className="label-root">Couleur</label>
            <input className="input-root" value={form.color} onChange={(event) => set('color', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Année</label>
            <input type="number" className="input-root" value={form.year} onChange={(event) => set('year', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Type</label>
            <input className="input-root" value={form.type} onChange={(event) => set('type', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Places</label>
            <input type="number" className="input-root" value={form.seats} onChange={(event) => set('seats', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Statut</label>
            <select className="input-root" value={form.status} onChange={(event) => set('status', event.target.value as VehicleStatus)}>
              <option value="available">Disponible</option>
              <option value="in_service">En service</option>
              <option value="maintenance">En maintenance</option>
              <option value="immobilized">Immobilisé</option>
              <option value="sold">Vendu</option>
            </select>
          </div>
          <div>
            <label className="label-root">Châssis</label>
            <input className="input-root" value={form.chassisNumber} onChange={(event) => set('chassisNumber', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Moteur</label>
            <input className="input-root" value={form.engineNumber} onChange={(event) => set('engineNumber', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Kilométrage actuel</label>
            <input type="number" className="input-root" value={form.mileage} onChange={(event) => set('mileage', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Date d'acquisition</label>
            <input type="date" className="input-root" value={form.acquiredAt} onChange={(event) => set('acquiredAt', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Prix d'achat ({db.company.currency})</label>
            <input type="number" className="input-root" value={form.purchasePrice} onChange={(event) => set('purchasePrice', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Photo (URL)</label>
            <input className="input-root" value={form.photo} onChange={(event) => set('photo', event.target.value)} placeholder="https://..." />
          </div>
        </div>
        <div>
          <label className="label-root">Observations</label>
          <textarea className="input-root min-h-[80px]" value={form.notes} onChange={(event) => set('notes', event.target.value)} />
        </div>
      </form>
    </Modal>
  )
}
