import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiStopCircle } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { todayISO, toDateInput } from '../../../lib/format'
import type { Assignment } from '../../../types'

interface EndAssignmentModalProps {
  open: boolean
  onClose: () => void
  assignment: Assignment | null
}

export default function EndAssignmentModal({ open, onClose, assignment }: EndAssignmentModalProps) {
  const { endAssignment } = useData()
  const { notify } = useToast()
  const [endDate, setEndDate] = useState(todayISO())
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (!open) return
    setEndDate(assignment ? toDateInput(assignment.endDate) : todayISO())
    setReason('')
  }, [open, assignment])

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!assignment) return
    if (!reason.trim()) {
      notify('Le motif de fin d’affectation est obligatoire.', 'error')
      return
    }
    if (endDate < assignment.startDate) {
      notify('La date de fin ne peut pas précéder le début de l’affectation.', 'error')
      return
    }
    try {
      const waived = endAssignment(assignment.id, endDate, reason.trim())
      notify(
        waived > 0
          ? `L’affectation ${assignment.number} est terminée. ${waived} échéance(s) future(s) annulée(s).`
          : `L’affectation ${assignment.number} est terminée.`,
      )
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Impossible de terminer l’affectation.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Terminer l’affectation"
      subtitle={assignment ? `${assignment.number} — cette action libère le véhicule.` : ''}
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="end-assignment-form" className="btn-primary-root bg-danger hover:bg-danger/90">
            <FiStopCircle className="h-4 w-4" />
            Terminer l’affectation
          </button>
        </>
      }
    >
      <form id="end-assignment-form" onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label-root">Date de fin effective</label>
          <input type="date" className="input-root" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </div>
        <div>
          <label className="label-root">Motif *</label>
          <textarea
            className="input-root min-h-[90px]"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Fin de contrat, changement de chauffeur, immobilisation..."
          />
        </div>
        <p className="border border-warning/30 bg-warning/5 p-3 text-xs leading-relaxed text-body dark:text-body-dark">
          Les échéances déjà générées restent consultables dans les dettes. Le véhicule repasse au statut
          « Disponible » s’il était en service.
        </p>
      </form>
    </Modal>
  )
}
