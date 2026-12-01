import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { addDaysISO, toDateInput, todayISO } from '../../../lib/format'
import { buildDueSchedule, driverName, getDriver, getVehicle, vehicleLabel } from '../../../lib/domain'
import { nextAssignmentNumber, uid } from '../../../lib/ids'
import type { Assignment, ConditionChange, Due, PaymentFrequency } from '../../../types'

interface AssignmentFormModalProps {
  open: boolean
  onClose: () => void
  assignment?: Assignment | null
}

interface FormState {
  driverId: string
  vehicleId: string
  startDate: string
  endDate: string
  expectedAmount: string
  frequency: PaymentFrequency
  customPeriodDays: string
  dueTime: string
  workingDays: string
  restDays: string
  breakdownTerms: string
  absenceTerms: string
  notes: string
}

const emptyForm: FormState = {
  driverId: '',
  vehicleId: '',
  startDate: todayISO(),
  endDate: addDaysISO(todayISO(), 30),
  expectedAmount: '0',
  frequency: 'daily',
  customPeriodDays: '7',
  dueTime: '18:00',
  workingDays: 'Lundi au samedi',
  restDays: 'Dimanche',
  breakdownTerms: 'Les jours d’immobilisation justifiée sont déduits après validation.',
  absenceTerms: 'Toute absence non justifiée reste due.',
  notes: '',
}

export default function AssignmentFormModal({ open, onClose, assignment }: AssignmentFormModalProps) {
  const { db, updateDb, recordAudit, currentUser } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (!open) return
    if (assignment) {
      setForm({
        driverId: assignment.driverId,
        vehicleId: assignment.vehicleId,
        startDate: toDateInput(assignment.startDate),
        endDate: toDateInput(assignment.endDate),
        expectedAmount: String(assignment.expectedAmount),
        frequency: assignment.frequency,
        customPeriodDays: String(assignment.customPeriodDays),
        dueTime: assignment.dueTime,
        workingDays: assignment.workingDays,
        restDays: assignment.restDays,
        breakdownTerms: assignment.breakdownTerms,
        absenceTerms: assignment.absenceTerms,
        notes: assignment.notes,
      })
    } else {
      setForm({
        ...emptyForm,
        startDate: todayISO(),
        endDate: addDaysISO(todayISO(), 30),
      })
    }
  }, [open, assignment])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const driverOptions = db.drivers.filter(
    (driver) =>
      (driver.status === 'active' || driver.id === assignment?.driverId) &&
      (!db.assignments.some(
        (item) =>
          item.driverId === driver.id &&
          item.status === 'active' &&
          item.id !== assignment?.id,
      ) ||
        driver.id === assignment?.driverId),
  )

  const vehicleOptions = db.vehicles.filter(
    (vehicle) =>
      (['available', 'in_service'].includes(vehicle.status) || vehicle.id === assignment?.vehicleId) &&
      (!db.assignments.some(
        (item) =>
          item.vehicleId === vehicle.id &&
          item.status === 'active' &&
          item.id !== assignment?.id,
      ) ||
        vehicle.id === assignment?.vehicleId),
  )

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.driverId) return notify('Sélectionnez un chauffeur.', 'error')
    if (!form.vehicleId) return notify('Sélectionnez un véhicule.', 'error')
    if (!form.startDate || !form.endDate) return notify('Les dates sont obligatoires.', 'error')
    if (form.endDate < form.startDate) return notify('La date de fin doit suivre la date de début.', 'error')
    const amount = Number(form.expectedAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      return notify('Le montant attendu doit être supérieur à zéro.', 'error')
    }

    const driverBusy = db.assignments.some(
      (item) =>
        item.driverId === form.driverId &&
        item.status === 'active' &&
        item.id !== assignment?.id,
    )
    if (driverBusy) return notify('Ce chauffeur a déjà une affectation active.', 'error')
    const vehicleBusy = db.assignments.some(
      (item) =>
        item.vehicleId === form.vehicleId &&
        item.status === 'active' &&
        item.id !== assignment?.id,
    )
    if (vehicleBusy) return notify('Ce véhicule est déjà affecté à un chauffeur.', 'error')

    const base = {
      driverId: form.driverId,
      vehicleId: form.vehicleId,
      startDate: form.startDate,
      endDate: form.endDate,
      expectedAmount: amount,
      frequency: form.frequency,
      customPeriodDays: Number(form.customPeriodDays) || 7,
      dueTime: form.dueTime,
      workingDays: form.workingDays.trim(),
      restDays: form.restDays.trim(),
      breakdownTerms: form.breakdownTerms.trim(),
      absenceTerms: form.absenceTerms.trim(),
      notes: form.notes.trim(),
    }

    if (assignment) {
      const conditionChanged =
        assignment.expectedAmount !== base.expectedAmount ||
        assignment.frequency !== base.frequency ||
        assignment.customPeriodDays !== base.customPeriodDays
      const condition: ConditionChange | null = conditionChanged
        ? {
            id: uid('cond'),
            effectiveFrom: todayISO(),
            amount: base.expectedAmount,
            frequency: base.frequency,
            note: 'Condition modifiée depuis la fiche d’affectation.',
          }
        : null

      updateDb((draft) => {
        const target = draft.assignments.find((item) => item.id === assignment.id)
        if (!target) throw new Error('Affectation introuvable.')
        const previousVehicleId = target.vehicleId
        Object.assign(target, base)
        if (condition) target.conditionHistory.push(condition)
        if (previousVehicleId !== base.vehicleId) {
          const previousVehicle = draft.vehicles.find((item) => item.id === previousVehicleId)
          if (previousVehicle && previousVehicle.status === 'in_service') {
            previousVehicle.status = 'available'
          }
        }
        const vehicle = draft.vehicles.find((item) => item.id === base.vehicleId)
        if (vehicle && vehicle.status !== 'sold') vehicle.status = 'in_service'
      })
      recordAudit(
        'Modification affectation',
        'Affectation',
        assignment.id,
        assignment.number,
        assignment.number,
        condition
          ? 'Conditions de versement mises à jour'
          : 'Mise à jour de l’affectation',
      )
      notify('L’affectation a été mise à jour.')
    } else {
      const newAssignment: Assignment = {
        id: uid('aff'),
        number: nextAssignmentNumber(db.assignments),
        ...base,
        status: 'active',
        conditionHistory: [
          {
            id: uid('cond'),
            effectiveFrom: base.startDate,
            amount: base.expectedAmount,
            frequency: base.frequency,
            note: 'Condition initiale.',
          },
        ],
        createdAt: new Date().toISOString(),
      }

      updateDb((draft) => {
        draft.assignments.unshift(newAssignment)
        const vehicle = draft.vehicles.find((item) => item.id === newAssignment.vehicleId)
        if (vehicle && vehicle.status !== 'sold') vehicle.status = 'in_service'

        const drafts = buildDueSchedule(
          newAssignment,
          newAssignment.startDate,
          newAssignment.endDate || addDaysISO(todayISO(), 30),
        )
        for (const item of drafts) {
          const due: Due = {
            id: uid('due'),
            assignmentId: newAssignment.id,
            driverId: newAssignment.driverId,
            vehicleId: newAssignment.vehicleId,
            periodStart: item.periodStart,
            periodEnd: item.periodEnd,
            dueDate: item.dueDate,
            expectedAmount: item.expectedAmount,
            paidAmount: 0,
            status: 'pending',
            note: '',
          }
          draft.dues.push(due)
        }
        draft.audit.unshift({
          id: uid('aud'),
          date: new Date().toISOString(),
          userId: currentUser?.id ?? '',
          action: 'Création affectation',
          entity: 'Affectation',
          entityId: newAssignment.id,
          oldValue: '',
          newValue: `${newAssignment.number} — ${driverName(getDriver(draft, newAssignment.driverId))} / ${vehicleLabel(getVehicle(draft, newAssignment.vehicleId))}`,
          reason: `${drafts.length} échéance(s) générée(s)`,
        })
      })
      notify(`Affectation ${newAssignment.number} créée avec ${buildDueSchedule(newAssignment, newAssignment.startDate, newAssignment.endDate || addDaysISO(todayISO(), 30)).length} échéance(s).`)
    }

    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={assignment ? `Modifier ${assignment.number}` : 'Nouvelle affectation'}
      subtitle="Chauffeur, véhicule, montant attendu et conditions de versement."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="assignment-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            {assignment ? 'Enregistrer' : 'Créer l’affectation'}
          </button>
        </>
      }
    >
      <form id="assignment-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Chauffeur *</label>
            <select className="input-root" value={form.driverId} onChange={(event) => set('driverId', event.target.value)}>
              <option value="">Sélectionner un chauffeur</option>
              {driverOptions.map((driver) => (
                <option key={driver.id} value={driver.id}>
                  {driverName(driver)} ({driver.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-root">Véhicule *</label>
            <select className="input-root" value={form.vehicleId} onChange={(event) => set('vehicleId', event.target.value)}>
              <option value="">Sélectionner un véhicule</option>
              {vehicleOptions.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicleLabel(vehicle)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-root">Date de début *</label>
            <input type="date" className="input-root" value={form.startDate} onChange={(event) => set('startDate', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Date de fin *</label>
            <input type="date" className="input-root" value={form.endDate} onChange={(event) => set('endDate', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Montant attendu ({db.company.currency}) *</label>
            <input type="number" className="input-root" value={form.expectedAmount} onChange={(event) => set('expectedAmount', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Fréquence</label>
            <select className="input-root" value={form.frequency} onChange={(event) => set('frequency', event.target.value as PaymentFrequency)}>
              <option value="daily">Journalier</option>
              <option value="weekly">Hebdomadaire</option>
              <option value="monthly">Mensuel</option>
              <option value="custom">Personnalisé</option>
            </select>
          </div>
          {form.frequency === 'custom' && (
            <div>
              <label className="label-root">Période personnalisée (jours)</label>
              <input type="number" className="input-root" value={form.customPeriodDays} onChange={(event) => set('customPeriodDays', event.target.value)} />
            </div>
          )}
          <div>
            <label className="label-root">Heure limite de versement</label>
            <input type="time" className="input-root" value={form.dueTime} onChange={(event) => set('dueTime', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Jours travaillés</label>
            <input className="input-root" value={form.workingDays} onChange={(event) => set('workingDays', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Jours de repos</label>
            <input className="input-root" value={form.restDays} onChange={(event) => set('restDays', event.target.value)} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Conditions en cas de panne</label>
            <textarea className="input-root min-h-[80px]" value={form.breakdownTerms} onChange={(event) => set('breakdownTerms', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Conditions en cas d'absence</label>
            <textarea className="input-root min-h-[80px]" value={form.absenceTerms} onChange={(event) => set('absenceTerms', event.target.value)} />
          </div>
        </div>
        <div>
          <label className="label-root">Notes internes</label>
          <textarea className="input-root min-h-[70px]" value={form.notes} onChange={(event) => set('notes', event.target.value)} />
        </div>
      </form>
    </Modal>
  )
}
