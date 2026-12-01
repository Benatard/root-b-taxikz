import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { driverName, vehicleLabel } from '../../../lib/domain'
import { addDaysISO, todayISO } from '../../../lib/format'
import type { DocumentType } from '../../../types'

interface DocumentFormModalProps {
  open: boolean
  onClose: () => void
}

interface FormState {
  type: DocumentType
  title: string
  reference: string
  driverId: string
  vehicleId: string
  issuedAt: string
  expiresAt: string
  fileUrl: string
  notes: string
}

const emptyForm: FormState = {
  type: 'insurance',
  title: '',
  reference: '',
  driverId: '',
  vehicleId: '',
  issuedAt: todayISO(),
  expiresAt: addDaysISO(todayISO(), 365),
  fileUrl: '',
  notes: '',
}

export default function DocumentFormModal({ open, onClose }: DocumentFormModalProps) {
  const { db, addDocument } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (open) {
      setForm({
        ...emptyForm,
        issuedAt: todayISO(),
        expiresAt: addDaysISO(todayISO(), 365),
      })
    }
  }, [open])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.title.trim()) return notify('Le titre du document est obligatoire.', 'error')
    if (!form.driverId && !form.vehicleId) {
      return notify('Rattachez le document à un chauffeur ou à un véhicule.', 'error')
    }
    try {
      addDocument({
        type: form.type,
        title: form.title.trim(),
        reference: form.reference.trim(),
        driverId: form.driverId,
        vehicleId: form.vehicleId,
        issuedAt: form.issuedAt,
        expiresAt: form.expiresAt,
        fileUrl: form.fileUrl.trim(),
        notes: form.notes.trim(),
      })
      notify('Le document a été enregistré.')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Enregistrement impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau document"
      subtitle="Permis, assurance, carte rose, contrat ou autorisation."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="document-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            Enregistrer le document
          </button>
        </>
      }
    >
      <form id="document-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label-root">Type</label>
            <select className="input-root" value={form.type} onChange={(event) => set('type', event.target.value as DocumentType)}>
              <option value="license">Permis de conduire</option>
              <option value="registration">Carte rose</option>
              <option value="insurance">Assurance</option>
              <option value="technical">Contrôle technique</option>
              <option value="transport_auth">Autorisation de transport</option>
              <option value="contract">Contrat</option>
              <option value="receipt">Reçu</option>
              <option value="invoice">Facture</option>
              <option value="other">Autre document</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Titre *</label>
            <input className="input-root" value={form.title} onChange={(event) => set('title', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Référence</label>
            <input className="input-root" value={form.reference} onChange={(event) => set('reference', event.target.value)} />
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
            <label className="label-root">Véhicule</label>
            <select className="input-root" value={form.vehicleId} onChange={(event) => set('vehicleId', event.target.value)}>
              <option value="">Aucun véhicule</option>
              {db.vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicleLabel(vehicle)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-root">Délivré le</label>
            <input type="date" className="input-root" value={form.issuedAt} onChange={(event) => set('issuedAt', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Expire le</label>
            <input type="date" className="input-root" value={form.expiresAt} onChange={(event) => set('expiresAt', event.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Fichier (URL)</label>
            <input className="input-root" value={form.fileUrl} onChange={(event) => set('fileUrl', event.target.value)} placeholder="https://..." />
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
