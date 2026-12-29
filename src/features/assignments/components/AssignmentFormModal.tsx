import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { addDaysISO, formatDate, toDateInput, todayISO } from '../../../lib/format'
import { DEFAULT_DRIVER_DAY_EVERY, appendMissingDues, applyDriverDayRule, driverName, nextDriverDay, dueHorizon, getDriver, getVehicle, localDayKey, vehicleLabel } from '../../../lib/domain'
import { nextAssignmentNumber, uid } from '../../../lib/ids'
import type { Assignment, ConditionChange, PaymentFrequency } from '../../../types'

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
  /** Date à partir de laquelle un nouveau montant s'applique (modification). */
  amountFrom: string
  frequency: PaymentFrequency
  customPeriodDays: string
  /** Jour chauffeur : 1 jour sur N (journalier uniquement, vide = aucun). */
  driverDayEvery: string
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
  amountFrom: todayISO(),
  frequency: 'daily',
  customPeriodDays: '7',
  driverDayEvery: String(DEFAULT_DRIVER_DAY_EVERY),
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
        amountFrom: todayISO(),
        frequency: assignment.frequency,
        customPeriodDays: String(assignment.customPeriodDays),
        driverDayEvery: assignment.driverDayEvery >= 2 ? String(assignment.driverDayEvery) : '',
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
        // Montant et fréquence par défaut définis dans Paramètres > Agence.
        expectedAmount: db.company.defaultAmount > 0 ? String(db.company.defaultAmount) : '',
        frequency: db.company.defaultFrequency || 'daily',
        // Jour chauffeur par défaut défini dans Paramètres > Agence (0 = aucun).
        driverDayEvery:
          (db.company.defaultDriverDayEvery ?? DEFAULT_DRIVER_DAY_EVERY) >= 2
            ? String(db.company.defaultDriverDayEvery ?? DEFAULT_DRIVER_DAY_EVERY)
            : '',
        startDate: todayISO(),
        endDate: addDaysISO(todayISO(), 30),
        amountFrom: todayISO(),
      })
    }
    // Initialisation à l'ouverture uniquement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, assignment])

  const driverDayN = Math.floor(Number(form.driverDayEvery))
  const driverDayHint =
    driverDayN >= 2
      ? `Compté depuis le début du contrat : ${driverDayN - 1} jour(s) pour l’agence, le ${driverDayN}e pour le chauffeur (pas d’échéance). Prochain : ${formatDate(
          nextDriverDay({ ...(assignment ?? ({} as Assignment)), startDate: form.startDate, endDate: form.endDate, frequency: 'daily', driverDayEvery: driverDayN } as Assignment),
        ) || '—'}.`
      : 'Vide : pas de jour réservé au chauffeur.'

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
      driverDayEvery:
        form.frequency === 'daily' && Math.floor(Number(form.driverDayEvery)) >= 2
          ? Math.floor(Number(form.driverDayEvery))
          : 0,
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
      const amountChanged = assignment.expectedAmount !== base.expectedAmount
      const amountFrom = form.amountFrom || todayISO()
      if (amountChanged && amountFrom < toDateInput(assignment.startDate)) {
        return notify('La date d’application ne peut pas précéder le début de l’affectation.', 'error')
      }
      const condition: ConditionChange | null = conditionChanged
        ? {
            id: uid('cond'),
            effectiveFrom: amountChanged ? amountFrom : todayISO(),
            amount: base.expectedAmount,
            frequency: base.frequency,
            note: 'Condition modifiée depuis la fiche d’affectation.',
          }
        : null

      let updatedDues = 0
      let driverDays = { waived: 0, restored: 0 }
      updateDb((draft) => {
        const target = draft.assignments.find((item) => item.id === assignment.id)
        if (!target) throw new Error('Affectation introuvable.')
        const previousVehicleId = target.vehicleId
        Object.assign(target, base)
        if (condition) {
          // Sans entrée initiale, l'ancien montant serait perdu pour les jours
          // précédant la date d'effet : on la garde avant d'ajouter la nouvelle.
          const start = localDayKey(target.startDate)
          if (amountChanged && !target.conditionHistory.some((c) => localDayKey(c.effectiveFrom) <= start)) {
            target.conditionHistory.unshift({
              id: uid('cond'),
              effectiveFrom: start,
              amount: assignment.expectedAmount,
              frequency: assignment.frequency,
              note: 'Conditions initiales.',
            })
          }
          target.conditionHistory.push(condition)
        }
        if (amountChanged) {
          // Les échéances à partir de la date choisie qui n'ont encore rien reçu
          // prennent le nouveau montant ; celles déjà (partiellement) payées restent.
          for (const due of draft.dues) {
            if (
              due.assignmentId === target.id &&
              due.status !== 'waived' &&
              due.paidAmount === 0 &&
              localDayKey(due.periodStart) >= amountFrom
            ) {
              due.expectedAmount = base.expectedAmount
              updatedDues += 1
            }
          }
        }
        if (previousVehicleId !== base.vehicleId) {
          const previousVehicle = draft.vehicles.find((item) => item.id === previousVehicleId)
          if (previousVehicle && previousVehicle.status === 'in_service') {
            previousVehicle.status = 'available'
          }
        }
        const vehicle = draft.vehicles.find((item) => item.id === base.vehicleId)
        if (vehicle && vehicle.status !== 'sold') vehicle.status = 'in_service'
        // Jour chauffeur : annule les échéances impayées de ses jours, rétablit
        // celles qui ne le sont plus (si la règle a changé).
        driverDays = applyDriverDayRule(draft, target)
      })
      if (driverDays.waived || driverDays.restored) {
        recordAudit(
          'Jour chauffeur',
          'Affectation',
          assignment.id,
          '',
          base.driverDayEvery ? `1 jour sur ${base.driverDayEvery}` : 'Aucun',
          `${driverDays.waived} échéance(s) annulée(s), ${driverDays.restored} rétablie(s)`,
        )
      }
      recordAudit(
        'Modification affectation',
        'Affectation',
        assignment.id,
        assignment.number,
        assignment.number,
        amountChanged
          ? `Montant ${assignment.expectedAmount} → ${base.expectedAmount} ${db.company.currency} à partir du ${amountFrom} : ${updatedDues} échéance(s) mise(s) à jour`
          : condition
            ? 'Conditions de versement mises à jour'
            : 'Mise à jour de l’affectation',
      )
      notify(
        amountChanged
          ? `Affectation mise à jour : nouveau montant appliqué à ${updatedDues} échéance(s) à partir du ${formatDate(amountFrom)}.`
          : driverDays.waived || driverDays.restored
            ? `Affectation mise à jour : ${driverDays.waived} jour(s) chauffeur annulé(s), ${driverDays.restored} échéance(s) rétablie(s).`
            : 'L’affectation a été mise à jour.',
      )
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

      let generated = 0
      updateDb((draft) => {
        draft.assignments.unshift(newAssignment)
        const vehicle = draft.vehicles.find((item) => item.id === newAssignment.vehicleId)
        if (vehicle && vehicle.status !== 'sold') vehicle.status = 'in_service'

        // Les échéances suivantes sont ajoutées automatiquement au fil des jours.
        generated = appendMissingDues(draft, newAssignment, dueHorizon(newAssignment)).length
        draft.audit.unshift({
          id: uid('aud'),
          date: new Date().toISOString(),
          userId: currentUser?.id ?? '',
          action: 'Création affectation',
          entity: 'Affectation',
          entityId: newAssignment.id,
          oldValue: '',
          newValue: `${newAssignment.number} — ${driverName(getDriver(draft, newAssignment.driverId))} / ${vehicleLabel(getVehicle(draft, newAssignment.vehicleId))}`,
          reason: `${generated} échéance(s) générée(s)`,
        })
      })
      notify(`Affectation ${newAssignment.number} créée avec ${generated} échéance(s).`)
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
            {!assignment && db.company.defaultAmount > 0 && (
              <p className="mt-1 text-[11px] text-body dark:text-body-dark">
                Montant par défaut des Paramètres, modifiable pour ce chauffeur.
              </p>
            )}
          </div>
          {assignment && Number(form.expectedAmount) !== assignment.expectedAmount && (
            <div>
              <label className="label-root">Nouveau montant applicable à partir du</label>
              <input
                type="date"
                className="input-root"
                value={form.amountFrom}
                min={toDateInput(assignment.startDate)}
                onChange={(event) => set('amountFrom', event.target.value)}
              />
              <p className="mt-1 text-[11px] text-body dark:text-body-dark">
                Les échéances à partir de cette date sans versement prendront le nouveau montant.
              </p>
            </div>
          )}
          <div>
            <label className="label-root">Fréquence</label>
            <select className="input-root" value={form.frequency} onChange={(event) => set('frequency', event.target.value as PaymentFrequency)}>
              <option value="daily">Journalier</option>
              <option value="weekly">Hebdomadaire</option>
              <option value="monthly">Mensuel</option>
              <option value="custom">Personnalisé</option>
            </select>
          </div>
          {form.frequency === 'daily' && (
            <div>
              <label className="label-root">Jour chauffeur (1 jour sur N)</label>
              <input
                type="number"
                min={2}
                className="input-root"
                placeholder="Aucun"
                value={form.driverDayEvery}
                onChange={(event) => set('driverDayEvery', event.target.value)}
              />
              <p className="mt-1 text-[11px] text-body dark:text-body-dark">
                {driverDayHint}
              </p>
            </div>
          )}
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
