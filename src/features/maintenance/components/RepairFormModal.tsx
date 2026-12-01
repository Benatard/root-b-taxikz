import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiTool } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { vehicleLabel } from '../../../lib/domain'
import { addDaysISO, todayISO } from '../../../lib/format'
import type { RepairStatus } from '../../../types'

interface RepairFormModalProps {
  open: boolean
  onClose: () => void
  initialBreakdownId?: string
}

interface FormState {
  breakdownId: string
  garage: string
  diagnosis: string
  estimatedCost: string
  actualCost: string
  startDate: string
  endDate: string
  parts: string
  notes: string
  status: RepairStatus
}

const emptyForm: FormState = {
  breakdownId: '',
  garage: '',
  diagnosis: '',
  estimatedCost: '',
  actualCost: '',
  startDate: todayISO(),
  endDate: addDaysISO(todayISO(), 2),
  parts: '',
  notes: '',
  status: 'planned',
}

export default function RepairFormModal({ open, onClose, initialBreakdownId }: RepairFormModalProps) {
  const { db, addRepair } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  const openBreakdowns = db.breakdowns.filter(
    (breakdown) => !['repaired', 'closed'].includes(breakdown.status),
  )

  useEffect(() => {
    if (!open) return
    const available = db.breakdowns.filter(
      (breakdown) => !['repaired', 'closed'].includes(breakdown.status),
    )
    setForm({
      ...emptyForm,
      breakdownId:
        initialBreakdownId && available.some((item) => item.id === initialBreakdownId)
          ? initialBreakdownId
          : available[0]?.id ?? '',
      startDate: todayISO(),
      endDate: addDaysISO(todayISO(), 2),
    })
  }, [open, initialBreakdownId, db.breakdowns])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const selectedBreakdown = db.breakdowns.find((item) => item.id === form.breakdownId)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!selectedBreakdown) return notify('Sélectionnez une panne à réparer.', 'error')
    if (!form.garage.trim()) return notify('Le garage est obligatoire.', 'error')
    if (!form.diagnosis.trim()) return notify('Le diagnostic est obligatoire.', 'error')

    try {
      addRepair({
        breakdownId: selectedBreakdown.id,
        vehicleId: selectedBreakdown.vehicleId,
        garage: form.garage.trim(),
        diagnosis: form.diagnosis.trim(),
        estimatedCost: Number(form.estimatedCost) || 0,
        actualCost: Number(form.actualCost) || 0,
        startDate: form.startDate,
        endDate: form.endDate,
        parts: form.parts.trim(),
        notes: form.notes.trim(),
        status: form.status,
      })
      notify('La réparation a été enregistrée.')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Enregistrement impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouvelle réparation"
      subtitle="Diagnostic, garage, coûts et avancement de l’intervention."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="repair-form" className="btn-primary-root" disabled={openBreakdowns.length === 0}>
            <FiTool className="h-4 w-4" />
            Enregistrer la réparation
          </button>
        </>
      }
    >
      <form id="repair-form" onSubmit={onSubmit} className="space-y-5">
        {openBreakdowns.length === 0 && (
          <p className="border border-warning/30 bg-warning/5 p-3 text-sm text-body dark:text-body-dark">
            Aucune panne ouverte. Déclarez d’abord une panne depuis l’onglet « Pannes ».
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Panne *</label>
            <select className="input-root" value={form.breakdownId} onChange={(event) => set('breakdownId', event.target.value)}>
              <option value="">Sélectionner une panne</option>
              {openBreakdowns.map((breakdown) => (
                <option key={breakdown.id} value={breakdown.id}>
                  {vehicleLabel(db.vehicles.find((vehicle) => vehicle.id === breakdown.vehicleId))} — {breakdown.description.slice(0, 40)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-root">Véhicule</label>
            <input
              className="input-root bg-gray2/60"
              readOnly
              value={selectedBreakdown ? vehicleLabel(db.vehicles.find((vehicle) => vehicle.id === selectedBreakdown.vehicleId)) : '—'}
            />
          </div>
          <div>
            <label className="label-root">Garage *</label>
            <input className="input-root" value={form.garage} onChange={(event) => set('garage', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Statut</label>
            <select className="input-root" value={form.status} onChange={(event) => set('status', event.target.value as RepairStatus)}>
              <option value="planned">Planifiée</option>
              <option value="in_progress">En cours</option>
              <option value="done">Terminée</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Diagnostic *</label>
            <input className="input-root" value={form.diagnosis} onChange={(event) => set('diagnosis', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Coût estimé ({db.company.currency})</label>
            <input type="number" className="input-root" value={form.estimatedCost} onChange={(event) => set('estimatedCost', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Coût réel ({db.company.currency})</label>
            <input type="number" className="input-root" value={form.actualCost} onChange={(event) => set('actualCost', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Début</label>
            <input type="date" className="input-root" value={form.startDate} onChange={(event) => set('startDate', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Fin</label>
            <input type="date" className="input-root" value={form.endDate} onChange={(event) => set('endDate', event.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Pièces utilisées</label>
            <input className="input-root" value={form.parts} onChange={(event) => set('parts', event.target.value)} />
          </div>
        </div>
        <div>
          <label className="label-root">Notes</label>
          <textarea className="input-root min-h-[70px]" value={form.notes} onChange={(event) => set('notes', event.target.value)} />
        </div>
        <p className="border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-body dark:text-body-dark">
          Une réparation terminée avec un coût réel crée automatiquement une dépense de catégorie
          « Réparation » et remet le véhicule en service s’il était immobilisé.
        </p>
      </form>
    </Modal>
  )
}
