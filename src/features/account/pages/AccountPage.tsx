import { useState } from 'react'
import type { FormEvent } from 'react'
import { FiKey, FiLock, FiShield, FiUser } from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import PageHeader from '../../../components/ui/PageHeader'
import { Badge } from '../../../components/ui/StatusBadge'
import { initials } from '../../../lib/format'
import { getRoleConfig, moduleInfo } from '../../../lib/permissions'

export default function AccountPage() {
  const { currentUser, changePassword } = useData()
  const { notify } = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  if (!currentUser) return null
  const config = getRoleConfig(currentUser.role)

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (newPassword !== confirmPassword) {
      notify('La confirmation ne correspond pas au nouveau mot de passe.', 'error')
      return
    }
    try {
      await changePassword(currentPassword, newPassword)
      notify('Votre mot de passe a été modifié.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Modification impossible.', 'error')
    }
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Mon compte"
        title="Profil et droits d'accès"
        subtitle="Consultez votre rôle, vos modules autorisés et modifiez votre mot de passe."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-6">
          <div className="card-root p-6">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center bg-primary text-xl font-extrabold text-white">
                {initials(currentUser.name)}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-extrabold text-black dark:text-white">
                  {currentUser.name}
                </h2>
                <p className="truncate text-sm text-body dark:text-body-dark">{currentUser.email}</p>
                <div className="mt-2">
                  <Badge tone="primary">{currentUser.role}</Badge>
                </div>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                  Modules
                </p>
                <p className="mt-1 text-xl font-extrabold text-black dark:text-white">
                  {config.modules.length}
                </p>
              </div>
              <div className="border border-stroke/70 p-3 dark:border-[#353E4D]">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                  Actions autorisées
                </p>
                <p className="mt-1 text-xl font-extrabold text-black dark:text-white">
                  {config.actions.length}
                </p>
              </div>
            </div>
          </div>

          <div className="card-root p-6">
            <div className="flex items-center gap-2">
              <FiShield className="h-5 w-5 text-primary" />
              <h2 className="text-base font-extrabold text-black dark:text-white">
                Modules accessibles
              </h2>
            </div>
            <p className="mt-1 text-xs text-body dark:text-body-dark">{config.description}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {config.modules.map((module) => (
                <span
                  key={module}
                  className="border border-stroke px-2.5 py-1 text-[11px] font-semibold text-dark dark:border-[#353E4D] dark:text-white"
                >
                  {moduleInfo[module].label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="card-root p-6">
          <div className="flex items-center gap-2">
            <FiKey className="h-5 w-5 text-primary" />
            <h2 className="text-base font-extrabold text-black dark:text-white">
              Modifier le mot de passe
            </h2>
          </div>
          <p className="mt-1 text-xs text-body dark:text-body-dark">
            Choisissez un mot de passe d’au moins 4 caractères.
          </p>

          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <div>
              <label className="label-root" htmlFor="current-password">
                Mot de passe actuel
              </label>
              <div className="relative">
                <FiLock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
                <input
                  id="current-password"
                  type="password"
                  className="input-root pl-10"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label-root" htmlFor="new-password">
                Nouveau mot de passe
              </label>
              <div className="relative">
                <FiKey className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
                <input
                  id="new-password"
                  type="password"
                  className="input-root pl-10"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label-root" htmlFor="confirm-password">
                Confirmer le nouveau mot de passe
              </label>
              <div className="relative">
                <FiUser className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
                <input
                  id="confirm-password"
                  type="password"
                  className="input-root pl-10"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </div>
            </div>
            <button type="submit" className="btn-primary-root w-full">
              <FiKey className="h-4 w-4" />
              Enregistrer le nouveau mot de passe
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
