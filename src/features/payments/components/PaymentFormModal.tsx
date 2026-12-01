import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { DueBadge } from '../../../components/ui/StatusBadge'
import {
  driverName,
  dueRemaining,
  getDriver,
  getVehicle,
  resolveDueStatus,
  vehicleLabel,
} from '../../../lib/domain'
import { formatDate, formatMoney, todayISO } from '../../../lib/format'
import type { Payment, PaymentMethod } from '../../../types'

interface PaymentFormModalProps {
  open: boolean
  onClose: () => void
  onRecorded?: (payment: Payment) => void
  initialAssignmentId?: string
}

interface FormState {
  assignmentId: string
  dueId: string
  amount: string
  method: PaymentMethod
  date: string
  reference: string
  note: string
}

const emptyForm: FormState = {
  assignmentId: '',
  dueId: '',
  amount: '',
  method: 'cash',
  date: todayISO(),
  reference: '',
  note: '',
}

export default function PaymentFormModal({
  open,
  onClose,
  onRecorded,
  initialAssignmentId,
}: PaymentFormModalProps) {
  const { db, recordPayment } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  const assignments = useMemo(
    () =>
      db.assignments
        .filter((assignment) => assignment.status === 'active')
        .sort((a, b) => a.number.localeCompare(b.number)),
    [db.assignments],
  )

  const dues = useMemo(
    () =>
      db.dues
        .filter(
          (due) =>
            due.assignmentId === form.assignmentId &&
            due.status !== 'waived' &&
            dueRemaining(due) > 0,
        )
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [db.dues, form.assignmentId],
  )

  const selectedDue = dues.find((due) => due.id === form.dueId)

  useEffect(() => {
    if (!open) return
    const assignmentId =
      initialAssignmentId && assignments.some((assignment) => assignment.id === initialAssignmentId)
        ? initialAssignmentId
        : assignments[0]?.id ?? ''
    setForm({ ...emptyForm, date: todayISO(), assignmentId })
  }, [open, initialAssignmentId, assignments])

  useEffect(() => {
    if (!form.assignmentId) return
    const first = db.dues
      .filter(
        (due) =>
          due.assignmentId === form.assignmentId &&
          due.status !== 'waived' &&
          dueRemaining(due) > 0,
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
    setForm((current) => {
      if (current.dueId && dues.some((due) => due.id === current.dueId)) return current
      return {
        ...current,
        dueId: first?.id ?? '',
        amount: first ? String(dueRemaining(first)) : '',
      }
    })
  }, [form.assignmentId, db.dues, dues])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onDueChange = (dueId: string) => {
    const due = dues.find((item) => item.id === dueId)
    setForm((current) => ({
      ...current,
      dueId,
      amount: due ? String(dueRemaining(due)) : '',
    }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.assignmentId) return notify('Sélectionnez une affectation.', 'error')
    if (!form.dueId) return notify('Sélectionnez une échéance.', 'error')
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      return notify('Le montant doit être supérieur à zéro.', 'error')
    }
    if (selectedDue && amount > dueRemaining(selectedDue)) {
      return notify('Le montant dépasse le reste dû de cette échéance.', 'error')
    }

    try {
      const payment = recordPayment({
        assignmentId: form.assignmentId,
        dueId: form.dueId,
        amount,
        method: form.method,
        reference: form.reference.trim(),
        note: form.note.trim(),
        date: form.date,
      })
      notify(`Versement enregistré — reçu ${payment.receiptNumber}.`)
      onRecorded?.(payment)
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Versement impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Enregistrer un versement"
      subtitle="Sélectionnez l’échéance, le montant reçu et le mode de paiement."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="payment-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            Enregistrer le versement
          </button>
        </>
      }
    >
      <form id="payment-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Affectation *</label>
            <select
              className="input-root"
              value={form.assignmentId}
              onChange={(event) => set('assignmentId', event.target.value)}
            >
              <option value="">Sélectionner une affectation</option>
              {assignments.map((assignment) => {
                const driver = getDriver(db, assignment.driverId)
                const vehicle = getVehicle(db, assignment.vehicleId)
                return (
                  <option key={assignment.id} value={assignment.id}>
                    {assignment.number} — {driverName(driver)} / {vehicle?.plate ?? vehicleLabel(vehicle)}
                  </option>
                )
              })}
            </select>
          </div>
          <div>
            <label className="label-root">Échéance à régler *</label>
            <select className="input-root" value={form.dueId} onChange={(event) => onDueChange(event.target.value)}>
              <option value="">Sélectionner une échéance</option>
              {dues.map((due) => (
                <option key={due.id} value={due.id}>
                  {formatDate(due.dueDate)} — reste {formatMoney(dueRemaining(due), db.company.currency)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedDue && (
          <div className="border border-primary/20 bg-primary/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-dark dark:text-white">
                  Période {formatDate(selectedDue.periodStart)} → {formatDate(selectedDue.periodEnd)}
                </p>
                <p className="mt-1 text-xs text-body dark:text-body-dark">
                  Attendu {formatMoney(selectedDue.expectedAmount, db.company.currency)} · Payé{' '}
                  {formatMoney(selectedDue.paidAmount, db.company.currency)} · Reste{' '}
                  <strong className="text-danger">{formatMoney(dueRemaining(selectedDue), db.company.currency)}</strong>
                </p>
              </div>
              <DueBadge status={resolveDueStatus(selectedDue)} />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label-root">Montant reçu ({db.company.currency}) *</label>
            <input
              type="number"
              className="input-root"
              value={form.amount}
              onChange={(event) => set('amount', event.target.value)}
              max={selectedDue ? dueRemaining(selectedDue) : undefined}
            />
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
          <div>
            <label className="label-root">Date du versement</label>
            <input type="date" className="input-root" value={form.date} onChange={(event) => set('date', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Référence</label>
            <input className="input-root" value={form.reference} onChange={(event) => set('reference', event.target.value)} placeholder="N° transaction..." />
          </div>
        </div>

        <div>
          <label className="label-root">Note</label>
          <textarea className="input-root min-h-[70px]" value={form.note} onChange={(event) => set('note', event.target.value)} />
        </div>
      </form>
    </Modal>
  )
}
