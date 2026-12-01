import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { todayISO } from '../../../lib/format'
import type { PaymentMethod, TreasuryType } from '../../../types'

interface TreasuryEntryFormModalProps {
  open: boolean
  onClose: () => void
}

interface FormState {
  date: string
  type: TreasuryType
  category: string
  amount: string
  method: PaymentMethod
  reference: string
  description: string
}

const emptyForm: FormState = {
  date: todayISO(),
  type: 'out',
  category: '',
  amount: '',
  method: 'cash',
  reference: '',
  description: '',
}

export default function TreasuryEntryFormModal({ open, onClose }: TreasuryEntryFormModalProps) {
  const { db, addTreasuryEntry } = useData()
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
    if (!form.category.trim()) return notify('La catégorie est obligatoire.', 'error')
    if (!Number.isFinite(amount) || amount <= 0) {
      return notify('Le montant doit être supérieur à zéro.', 'error')
    }
    if (!form.description.trim()) return notify('La description est obligatoire.', 'error')
    try {
      addTreasuryEntry({
        date: form.date,
        type: form.type,
        category: form.category.trim(),
        amount,
        method: form.method,
        reference: form.reference.trim(),
        description: form.description.trim(),
      })
      notify('Le mouvement de trésorerie a été enregistré.')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Enregistrement impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau mouvement de caisse"
      subtitle="Entrée ou sortie manuelle de trésorerie."
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="treasury-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            Enregistrer
          </button>
        </>
      }
    >
      <form id="treasury-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Date *</label>
            <input type="date" className="input-root" value={form.date} onChange={(event) => set('date', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Type *</label>
            <select className="input-root" value={form.type} onChange={(event) => set('type', event.target.value as TreasuryType)}>
              <option value="in">Entrée de caisse</option>
              <option value="out">Sortie de caisse</option>
            </select>
          </div>
          <div>
            <label className="label-root">Catégorie *</label>
            <input className="input-root" value={form.category} onChange={(event) => set('category', event.target.value)} placeholder="Apport, frais, salaire..." />
          </div>
          <div>
            <label className="label-root">Montant ({db.company.currency}) *</label>
            <input type="number" className="input-root" value={form.amount} onChange={(event) => set('amount', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Mode</label>
            <select className="input-root" value={form.method} onChange={(event) => set('method', event.target.value as PaymentMethod)}>
              <option value="cash">Espèces</option>
              <option value="mobile">Mobile Money</option>
              <option value="transfer">Virement bancaire</option>
              <option value="other">Autre</option>
            </select>
          </div>
          <div>
            <label className="label-root">Référence</label>
            <input className="input-root" value={form.reference} onChange={(event) => set('reference', event.target.value)} />
          </div>
        </div>
        <div>
          <label className="label-root">Description *</label>
          <textarea className="input-root min-h-[70px]" value={form.description} onChange={(event) => set('description', event.target.value)} />
        </div>
      </form>
    </Modal>
  )
}
