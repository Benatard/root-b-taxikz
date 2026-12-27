import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { nextDriverCode, uid } from '../../../lib/ids'
import { toDateInput, todayISO } from '../../../lib/format'
import type { Driver, DriverStatus } from '../../../types'

interface DriverFormModalProps {
  open: boolean
  onClose: () => void
  driver?: Driver | null
}

interface FormState {
  code: string
  firstName: string
  middleName: string
  lastName: string
  gender: 'M' | 'F'
  birthDate: string
  phone: string
  address: string
  emergencyContact: string
  licenseNumber: string
  licenseCategory: string
  licenseIssuedAt: string
  licenseExpiresAt: string
  photo: string
  hiredAt: string
  status: DriverStatus
  notes: string
}

const emptyForm: FormState = {
  code: '',
  firstName: '',
  middleName: '',
  lastName: '',
  gender: 'M',
  birthDate: '',
  phone: '',
  address: '',
  emergencyContact: '',
  licenseNumber: '',
  licenseCategory: 'B',
  licenseIssuedAt: todayISO(),
  licenseExpiresAt: '',
  photo: '',
  hiredAt: todayISO(),
  status: 'active',
  notes: '',
}

export default function DriverFormModal({ open, onClose, driver }: DriverFormModalProps) {
  const { db, updateDb, recordAudit } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (!open) return
    if (driver) {
      setForm({
        code: driver.code,
        firstName: driver.firstName,
        middleName: driver.middleName,
        lastName: driver.lastName,
        gender: driver.gender,
        birthDate: toDateInput(driver.birthDate),
        phone: driver.phone,
        address: driver.address,
        emergencyContact: driver.emergencyContact,
        licenseNumber: driver.licenseNumber,
        licenseCategory: driver.licenseCategory,
        licenseIssuedAt: toDateInput(driver.licenseIssuedAt),
        licenseExpiresAt: driver.licenseExpiresAt ? toDateInput(driver.licenseExpiresAt) : '',
        photo: driver.photo,
        hiredAt: toDateInput(driver.hiredAt),
        status: driver.status,
        notes: driver.notes,
      })
    } else {
      setForm({ ...emptyForm, code: nextDriverCode(db.drivers) })
    }
  }, [open, driver, db.drivers])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.firstName.trim() || !form.lastName.trim()) {
      notify('Le nom et le prénom sont obligatoires.', 'error')
      return
    }
    if (!form.phone.trim()) {
      notify('Le numéro de téléphone est obligatoire.', 'error')
      return
    }
    if (!form.licenseNumber.trim()) {
      notify('Le numéro du permis est obligatoire.', 'error')
      return
    }
    const duplicate = db.drivers.some(
      (item) => item.id !== driver?.id && item.code.toLowerCase() === form.code.trim().toLowerCase(),
    )
    if (duplicate) {
      notify('Ce code chauffeur est déjà utilisé.', 'error')
      return
    }

    const payload = {
      code: form.code.trim(),
      firstName: form.firstName.trim(),
      middleName: form.middleName.trim(),
      lastName: form.lastName.trim(),
      gender: form.gender,
      birthDate: form.birthDate,
      phone: form.phone.trim(),
      address: form.address.trim(),
      emergencyContact: form.emergencyContact.trim(),
      licenseNumber: form.licenseNumber.trim(),
      licenseCategory: form.licenseCategory.trim(),
      licenseIssuedAt: form.licenseIssuedAt,
      licenseExpiresAt: form.licenseExpiresAt,
      photo: form.photo.trim(),
      hiredAt: form.hiredAt,
      status: form.status,
      notes: form.notes.trim(),
    }

    if (driver) {
      updateDb((draft) => {
        const target = draft.drivers.find((item) => item.id === driver.id)
        if (!target) throw new Error('Chauffeur introuvable.')
        Object.assign(target, payload)
      })
      recordAudit(
        'Modification chauffeur',
        'Chauffeur',
        driver.id,
        `${driver.code} — ${driver.firstName} ${driver.lastName}`,
        `${payload.code} — ${payload.firstName} ${payload.lastName}`,
        'Mise à jour de la fiche chauffeur',
      )
      notify('La fiche chauffeur a été mise à jour.')
    } else {
      const newDriver: Driver = {
        id: uid('drv'),
        ...payload,
        createdAt: new Date().toISOString(),
      }
      updateDb((draft) => {
        draft.drivers.unshift(newDriver)
      })
      recordAudit(
        'Création chauffeur',
        'Chauffeur',
        newDriver.id,
        '',
        `${newDriver.code} — ${newDriver.firstName} ${newDriver.lastName}`,
        'Création de la fiche chauffeur',
      )
      notify(`Le chauffeur ${newDriver.firstName} ${newDriver.lastName} a été créé.`)
    }

    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={driver ? 'Modifier un chauffeur' : 'Nouveau chauffeur'}
      subtitle="Renseignez les informations personnelles, le permis et le statut."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="driver-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            {driver ? 'Enregistrer' : 'Créer le chauffeur'}
          </button>
        </>
      }
    >
      <form id="driver-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label-root">Code chauffeur *</label>
            <input className="input-root" value={form.code} onChange={(event) => set('code', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Statut</label>
            <select className="input-root" value={form.status} onChange={(event) => set('status', event.target.value as DriverStatus)}>
              <option value="active">Actif</option>
              <option value="suspended">Suspendu</option>
              <option value="leave">En congé</option>
              <option value="inactive">Inactif</option>
            </select>
          </div>
          <div>
            <label className="label-root">Sexe</label>
            <select className="input-root" value={form.gender} onChange={(event) => set('gender', event.target.value as 'M' | 'F')}>
              <option value="M">Masculin</option>
              <option value="F">Féminin</option>
            </select>
          </div>
          <div>
            <label className="label-root">Nom *</label>
            <input className="input-root" value={form.lastName} onChange={(event) => set('lastName', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Postnom</label>
            <input className="input-root" value={form.middleName} onChange={(event) => set('middleName', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Prénom *</label>
            <input className="input-root" value={form.firstName} onChange={(event) => set('firstName', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Date de naissance</label>
            <input type="date" className="input-root" value={form.birthDate} onChange={(event) => set('birthDate', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Téléphone *</label>
            <input className="input-root" value={form.phone} onChange={(event) => set('phone', event.target.value)} placeholder="+243 ..." />
          </div>
          <div>
            <label className="label-root">Date d'engagement</label>
            <input type="date" className="input-root" value={form.hiredAt} onChange={(event) => set('hiredAt', event.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-root">Adresse</label>
            <input className="input-root" value={form.address} onChange={(event) => set('address', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Personne à contacter</label>
            <input className="input-root" value={form.emergencyContact} onChange={(event) => set('emergencyContact', event.target.value)} placeholder="Nom · téléphone" />
          </div>
        </div>

        <div>
          <h3 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
            Permis de conduire
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label-root">Numéro du permis *</label>
              <input className="input-root" value={form.licenseNumber} onChange={(event) => set('licenseNumber', event.target.value)} />
            </div>
            <div>
              <label className="label-root">Catégorie</label>
              <input className="input-root" value={form.licenseCategory} onChange={(event) => set('licenseCategory', event.target.value)} />
            </div>
            <div>
              <label className="label-root">Délivré le</label>
              <input type="date" className="input-root" value={form.licenseIssuedAt} onChange={(event) => set('licenseIssuedAt', event.target.value)} />
            </div>
            <div>
              <label className="label-root">Expire le</label>
              <input type="date" className="input-root" value={form.licenseExpiresAt} onChange={(event) => set('licenseExpiresAt', event.target.value)} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Photo (URL)</label>
            <input className="input-root" value={form.photo} onChange={(event) => set('photo', event.target.value)} placeholder="https://..." />
          </div>
          <div>
            <label className="label-root">Observations</label>
            <input className="input-root" value={form.notes} onChange={(event) => set('notes', event.target.value)} />
          </div>
        </div>
      </form>
    </Modal>
  )
}
