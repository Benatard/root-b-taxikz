import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { driverName } from '../../../lib/domain'
import { todayISO } from '../../../lib/format'

interface AdvanceFormModalProps {
  open: boolean
  onClose: () => void
}

interface FormState {
  driverId: string
  date: string
  amount: string
  reason: string
  repaymentMode: string
  installments: string
  note: string
}

const emptyForm: FormState = {
  driverId: '',
  date: todayISO(),
  amount: '',
  reason: '',
  repaymentMode: 'Déduction sur versements',
  installments: '1',
  note: '',
}

export default function AdvanceFormModal({ open, onClose }: AdvanceFormModalProps) {
  const { db, createAdvance } = useData()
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
    if (!form.driverId) return notify('Sélectionnez un chauffeur.', 'error')
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      return notify("Le montant de l'avance doit être supérieur à zéro.", 'error')
    }
    if (!form.reason.trim()) return notify('Le motif est obligatoire.', 'error')

    try {
      createAdvance({
        driverId: form.driverId,
        date: form.date,
        amount,
        reason: form.reason.trim(),
        repaymentMode: form.repaymentMode.trim(),
        installments: Number(form.installments) || 1,
        note: form.note.trim(),
      })
      notify("L'avance a été accordée et sortie de la caisse.")
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Création impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouvelle avance"
      subtitle="Avance accordée à un chauffeur, avec mode de remboursement."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="advance-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            Accorder l’avance
          </button>
        </>
      }
    >
      <form id="advance-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label-root">Chauffeur *</label>
            <select className="input-root" value={form.driverId} onChange={(event) => set('driverId', event.target.value)}>
              <option value="">Sélectionner un chauffeur</option>
              {db.drivers
                .filter((driver) => driver.status === 'active')
                .map((driver) => (
                  <option key={driver.id} value={driver.id}>
                    {driverName(driver)} ({driver.code})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="label-root">Date *</label>
            <input type="date" className="input-root" value={form.date} onChange={(event) => set('date', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Montant ({db.company.currency}) *</label>
            <input type="number" className="input-root" value={form.amount} onChange={(event) => set('amount', event.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Motif *</label>
            <input className="input-root" value={form.reason} onChange={(event) => set('reason', event.target.value)} placeholder="Carburant, réparation, urgence..." />
          </div>
          <div>
            <label className="label-root">Nombre d'échéances</label>
            <input type="number" className="input-root" value={form.installments} onChange={(event) => set('installments', event.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Mode de remboursement</label>
            <input className="input-root" value={form.repaymentMode} onChange={(event) => set('repaymentMode', event.target.value)} />
          </div>
        </div>
        <div>
          <label className="label-root">Note</label>
          <textarea className="input-root min-h-[70px]" value={form.note} onChange={(event) => set('note', event.target.value)} />
        </div>
        <p className="border border-warning/30 bg-warning/5 p-3 text-xs leading-relaxed text-body dark:text-body-dark">
          L’avance crée automatiquement une sortie de caisse. Les remboursements sont enregistrés séparément
          et alimentent la trésorerie.
        </p>
      </form>
    </Modal>
  )
}
