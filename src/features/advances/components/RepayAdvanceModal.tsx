import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { advanceBalance, driverName, getDriver, methodLabels } from '../../../lib/domain'
import { formatDate, formatMoney, todayISO } from '../../../lib/format'
import type { Advance, PaymentMethod } from '../../../types'

interface RepayAdvanceModalProps {
  open: boolean
  onClose: () => void
  advance: Advance | null
}

export default function RepayAdvanceModal({ open, onClose, advance }: RepayAdvanceModalProps) {
  const { db, repayAdvance } = useData()
  const { notify } = useToast()
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayISO())
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open || !advance) return
    setAmount(String(advanceBalance(advance)))
    setDate(todayISO())
    setMethod('cash')
    setNote('')
  }, [open, advance])

  if (!advance) return null

  const currency = db.company.currency
  const driver = getDriver(db, advance.driverId)
  const balance = advanceBalance(advance)
  const repayments = db.advanceRepayments
    .filter((repayment) => repayment.advanceId === advance.id)
    .sort((a, b) => b.date.localeCompare(a.date))

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) {
      notify('Le montant doit être supérieur à zéro.', 'error')
      return
    }
    if (value > balance) {
      notify('Le remboursement dépasse le solde de l’avance.', 'error')
      return
    }
    try {
      repayAdvance({
        advanceId: advance.id,
        date,
        amount: value,
        method,
        note: note.trim(),
      })
      notify('Le remboursement a été enregistré.')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Remboursement impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Remboursement ${advance.reference}`}
      subtitle={`${driverName(driver)} · solde ${formatMoney(balance, currency)}`}
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="repay-form" className="btn-primary-root" disabled={balance <= 0}>
            <FiSave className="h-4 w-4" />
            Enregistrer le remboursement
          </button>
        </>
      }
    >
      <form id="repay-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Avance</p>
            <p className="mt-1 text-sm font-bold text-dark dark:text-white">{formatMoney(advance.amount, currency)}</p>
          </div>
          <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Déjà remboursé</p>
            <p className="mt-1 text-sm font-bold text-success">{formatMoney(advance.repaidAmount, currency)}</p>
          </div>
          <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">Solde</p>
            <p className="mt-1 text-sm font-bold text-danger">{formatMoney(balance, currency)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Montant remboursé ({currency}) *</label>
            <input type="number" className="input-root" value={amount} max={balance} onChange={(event) => setAmount(event.target.value)} />
          </div>
          <div>
            <label className="label-root">Date *</label>
            <input type="date" className="input-root" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div>
            <label className="label-root">Mode</label>
            <select className="input-root" value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>
              <option value="cash">Espèces</option>
              <option value="mobile">Mobile Money</option>
              <option value="transfer">Virement bancaire</option>
              <option value="other">Autre</option>
            </select>
          </div>
          <div>
            <label className="label-root">Note</label>
            <input className="input-root" value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
        </div>

        <div>
          <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Remboursements précédents
          </h3>
          <div className="space-y-2">
            {repayments.length === 0 && (
              <p className="border border-stroke/70 p-3 text-xs text-body dark:border-[#353E4D] dark:text-body-dark">
                Aucun remboursement enregistré.
              </p>
            )}
            {repayments.map((repayment) => (
              <div key={repayment.id} className="flex items-center justify-between gap-3 border border-stroke/70 p-3 text-xs dark:border-[#353E4D]">
                <span>{formatDate(repayment.date)} · {methodLabels[repayment.method]}</span>
                <strong className="text-success">{formatMoney(repayment.amount, currency)}</strong>
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  )
}
