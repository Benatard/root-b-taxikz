import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { formatMoney, todayISO } from '../../../lib/format'

interface CashSessionFormModalProps {
  open: boolean
  onClose: () => void
}

interface FormState {
  date: string
  openingAmount: string
  theoreticalAmount: string
  realAmount: string
  note: string
}

const emptyForm: FormState = {
  date: todayISO(),
  openingAmount: '0',
  theoreticalAmount: '0',
  realAmount: '0',
  note: '',
}

export default function CashSessionFormModal({ open, onClose }: CashSessionFormModalProps) {
  const { db, saveCashSession } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (open) setForm({ ...emptyForm, date: todayISO() })
  }, [open])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const difference = (Number(form.realAmount) || 0) - (Number(form.theoreticalAmount) || 0)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.date) return notify('La date est obligatoire.', 'error')
    try {
      saveCashSession({
        date: form.date,
        openingAmount: Number(form.openingAmount) || 0,
        theoreticalAmount: Number(form.theoreticalAmount) || 0,
        realAmount: Number(form.realAmount) || 0,
        note: form.note.trim(),
      })
      notify('La caisse a été clôturée.')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Clôture impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Clôturer la caisse"
      subtitle="Rapprochez le solde théorique et le montant réellement compté."
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="cash-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            Clôturer la caisse
          </button>
        </>
      }
    >
      <form id="cash-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Date *</label>
            <input type="date" className="input-root" value={form.date} onChange={(event) => set('date', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Fond de caisse initial ({db.company.currency})</label>
            <input type="number" className="input-root" value={form.openingAmount} onChange={(event) => set('openingAmount', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Solde théorique ({db.company.currency})</label>
            <input type="number" className="input-root" value={form.theoreticalAmount} onChange={(event) => set('theoreticalAmount', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Montant réel en caisse ({db.company.currency})</label>
            <input type="number" className="input-root" value={form.realAmount} onChange={(event) => set('realAmount', event.target.value)} />
          </div>
        </div>
        <div className={`border px-4 py-3 text-sm font-semibold ${difference === 0 ? 'border-success/30 bg-success/5 text-success' : 'border-danger/30 bg-danger/5 text-danger'}`}>
          Écart de caisse : {formatMoney(difference, db.company.currency)}
        </div>
        <div>
          <label className="label-root">Observation</label>
          <textarea className="input-root min-h-[70px]" value={form.note} onChange={(event) => set('note', event.target.value)} />
        </div>
      </form>
    </Modal>
  )
}
