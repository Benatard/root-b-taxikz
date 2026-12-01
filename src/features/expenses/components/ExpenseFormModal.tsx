import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { driverName, vehicleLabel } from '../../../lib/domain'
import { todayISO } from '../../../lib/format'
import type { ExpenseCategory, PaymentMethod } from '../../../types'

interface ExpenseFormModalProps {
  open: boolean
  onClose: () => void
}

interface FormState {
  date: string
  category: ExpenseCategory
  amount: string
  vehicleId: string
  driverId: string
  description: string
  paidBy: string
  method: PaymentMethod
  receiptUrl: string
  notes: string
}

const emptyForm: FormState = {
  date: todayISO(),
  category: 'fuel',
  amount: '',
  vehicleId: '',
  driverId: '',
  description: '',
  paidBy: '',
  method: 'cash',
  receiptUrl: '',
  notes: '',
}

export default function ExpenseFormModal({ open, onClose }: ExpenseFormModalProps) {
  const { db, addExpense } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (open) setForm({ ...emptyForm, date: todayISO() })
  }, [open])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      notify('Le montant de la dépense doit être supérieur à zéro.', 'error')
      return
    }
    if (!form.description.trim()) {
      notify('La description est obligatoire.', 'error')
      return
    }
    try {
      addExpense({
        date: form.date,
        category: form.category,
        amount,
        vehicleId: form.vehicleId,
        driverId: form.driverId,
        description: form.description.trim(),
        paidBy: form.paidBy.trim(),
        method: form.method,
        receiptUrl: form.receiptUrl.trim(),
        notes: form.notes.trim(),
      })
      notify('La dépense a été enregistrée.')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Enregistrement impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouvelle dépense"
      subtitle="Sortie de caisse, dépense véhicule ou frais administratif."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="expense-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            Enregistrer la dépense
          </button>
        </>
      }
    >
      <form id="expense-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label-root">Date *</label>
            <input type="date" className="input-root" value={form.date} onChange={(event) => set('date', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Catégorie *</label>
            <select className="input-root" value={form.category} onChange={(event) => set('category', event.target.value as ExpenseCategory)}>
              <option value="fuel">Carburant</option>
              <option value="repair">Réparation</option>
              <option value="maintenance">Entretien</option>
              <option value="parts">Achat de pièces</option>
              <option value="wash">Lavage</option>
              <option value="parking">Stationnement</option>
              <option value="admin">Frais administratifs</option>
              <option value="insurance">Assurance</option>
              <option value="taxes">Taxes et autorisations</option>
              <option value="salary">Salaire / rémunération</option>
              <option value="other">Autres dépenses</option>
            </select>
          </div>
          <div>
            <label className="label-root">Montant ({db.company.currency}) *</label>
            <input type="number" className="input-root" value={form.amount} onChange={(event) => set('amount', event.target.value)} />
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
            <label className="label-root">Mode de paiement</label>
            <select className="input-root" value={form.method} onChange={(event) => set('method', event.target.value as PaymentMethod)}>
              <option value="cash">Espèces</option>
              <option value="mobile">Mobile Money</option>
              <option value="transfer">Virement bancaire</option>
              <option value="other">Autre</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Description *</label>
            <input className="input-root" value={form.description} onChange={(event) => set('description', event.target.value)} placeholder="Carburant, vidange, pièce..." />
          </div>
          <div>
            <label className="label-root">Payé par</label>
            <input className="input-root" value={form.paidBy} onChange={(event) => set('paidBy', event.target.value)} placeholder="Nom du bénéficiaire" />
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Justificatif (URL)</label>
            <input className="input-root" value={form.receiptUrl} onChange={(event) => set('receiptUrl', event.target.value)} placeholder="https://..." />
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
