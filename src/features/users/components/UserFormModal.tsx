import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FiSave } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import Modal from '../../../components/ui/Modal'
import { driverName } from '../../../lib/domain'
import { uid } from '../../../lib/ids'
import { roleLabels } from '../../../lib/permissions'
import type { User, UserRole } from '../../../types'

interface UserFormModalProps {
  open: boolean
  onClose: () => void
  user?: User | null
}

interface FormState {
  name: string
  email: string
  role: UserRole
  status: 'active' | 'inactive'
  password: string
  driverId: string
}

const emptyForm: FormState = {
  name: '',
  email: '',
  role: 'Gestionnaire',
  status: 'active',
  password: '',
  driverId: '',
}

export default function UserFormModal({ open, onClose, user }: UserFormModalProps) {
  const { db, updateDb, recordAudit } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<FormState>(emptyForm)

  useEffect(() => {
    if (!open) return
    if (user) {
      setForm({
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        password: '',
        driverId: user.driverId ?? '',
      })
    } else {
      setForm(emptyForm)
    }
  }, [open, user])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!form.name.trim()) return notify('Le nom est obligatoire.', 'error')
    if (!form.email.trim()) return notify('L’email est obligatoire.', 'error')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return notify('L’adresse email est invalide.', 'error')
    }
    const duplicate = db.users.some(
      (item) =>
        item.id !== user?.id && item.email.trim().toLowerCase() === form.email.trim().toLowerCase(),
    )
    if (duplicate) return notify('Cet email est déjà utilisé.', 'error')
    if (form.role === 'Chauffeur' && !form.driverId) {
      return notify('Sélectionnez le chauffeur lié à ce compte.', 'error')
    }
    if (!user && form.password.length < 4) {
      return notify('Le mot de passe doit contenir au moins 4 caractères.', 'error')
    }
    if (user && form.password && form.password.length < 4) {
      return notify('Le nouveau mot de passe doit contenir au moins 4 caractères.', 'error')
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      role: form.role,
      status: form.status,
      driverId: form.role === 'Chauffeur' ? form.driverId : undefined,
    }

    if (user) {
      updateDb((draft) => {
        const target = draft.users.find((item) => item.id === user.id)
        if (!target) throw new Error('Utilisateur introuvable.')
        Object.assign(target, payload)
        if (form.password) target.password = form.password
      })
      recordAudit(
        'Modification utilisateur',
        'Utilisateur',
        user.id,
        `${user.name} · ${user.role}`,
        `${payload.name} · ${payload.role}`,
        'Mise à jour du compte',
      )
      notify('Le compte a été mis à jour.')
    } else {
      const created: User = {
        id: uid('usr'),
        ...payload,
        password: form.password,
      }
      updateDb((draft) => {
        draft.users.unshift(created)
      })
      recordAudit(
        'Création utilisateur',
        'Utilisateur',
        created.id,
        '',
        `${created.name} · ${created.role}`,
        'Création du compte',
      )
      notify(`Le compte de ${created.name} a été créé.`)
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={user ? 'Modifier un utilisateur' : 'Nouvel utilisateur'}
      subtitle="Compte, rôle et rattachement éventuel à un chauffeur."
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost-root">
            Annuler
          </button>
          <button type="submit" form="user-form" className="btn-primary-root">
            <FiSave className="h-4 w-4" />
            {user ? 'Enregistrer' : 'Créer le compte'}
          </button>
        </>
      }
    >
      <form id="user-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-root">Nom complet *</label>
            <input className="input-root" value={form.name} onChange={(event) => set('name', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Email *</label>
            <input type="email" className="input-root" value={form.email} onChange={(event) => set('email', event.target.value)} />
          </div>
          <div>
            <label className="label-root">Rôle *</label>
            <select className="input-root" value={form.role} onChange={(event) => set('role', event.target.value as UserRole)}>
              {(Object.keys(roleLabels) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-root">Statut</label>
            <select className="input-root" value={form.status} onChange={(event) => set('status', event.target.value as 'active' | 'inactive')}>
              <option value="active">Actif</option>
              <option value="inactive">Inactif</option>
            </select>
          </div>
          {form.role === 'Chauffeur' && (
            <div className="sm:col-span-2">
              <label className="label-root">Chauffeur rattaché *</label>
              <select className="input-root" value={form.driverId} onChange={(event) => set('driverId', event.target.value)}>
                <option value="">Sélectionner un chauffeur</option>
                {db.drivers.map((driver) => (
                  <option key={driver.id} value={driver.id}>
                    {driverName(driver)} ({driver.code})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="label-root">{user ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe *'}</label>
            <input type="password" className="input-root" value={form.password} onChange={(event) => set('password', event.target.value)} />
          </div>
        </div>
      </form>
    </Modal>
  )
}
