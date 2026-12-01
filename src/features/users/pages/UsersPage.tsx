import { useMemo, useState } from 'react'
import {
  FiEdit,
  FiSearch,
  FiShield,
  FiTrash2,
  FiUserCheck,
  FiUserPlus,
  FiUsers,
  FiUserX,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import { Badge } from '../../../components/ui/StatusBadge'
import { driverName, getDriver } from '../../../lib/domain'
import { formatNumber, initials } from '../../../lib/format'
import { roleLabels } from '../../../lib/permissions'
import type { User, UserRole } from '../../../types'
import UserFormModal from '../components/UserFormModal'

const roleTones: Record<UserRole, 'primary' | 'success' | 'warning'> = {
  Propriétaire: 'primary',
  Gestionnaire: 'success',
  Chauffeur: 'warning',
}

export default function UsersPage() {
  const { db, updateDb, recordAudit, currentUser } = useData()
  const { notify } = useToast()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return db.users.filter((user) => {
      const haystack = [user.name, user.email, user.role].join(' ').toLowerCase()
      if (term && !haystack.includes(term)) return false
      if (roleFilter !== 'all' && user.role !== roleFilter) return false
      return true
    })
  }, [db.users, search, roleFilter])

  const stats = useMemo(
    () => ({
      total: db.users.length,
      active: db.users.filter((user) => user.status === 'active').length,
      owners: db.users.filter((user) => user.role === 'Propriétaire').length,
      activeOwners: db.users.filter(
        (user) => user.role === 'Propriétaire' && user.status === 'active',
      ).length,
      drivers: db.users.filter((user) => user.role === 'Chauffeur').length,
    }),
    [db.users],
  )

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (user: User) => {
    setEditing(user)
    setFormOpen(true)
  }

  const toggleStatus = (user: User) => {
    if (user.id === currentUser?.id) {
      notify('Vous ne pouvez pas désactiver votre propre compte.', 'warning')
      return
    }
    const nextStatus = user.status === 'active' ? 'inactive' : 'active'
    if (user.role === 'Propriétaire' && nextStatus === 'inactive' && stats.activeOwners <= 1) {
      notify('Il doit rester au moins un propriétaire actif.', 'warning')
      return
    }
    updateDb((draft) => {
      const target = draft.users.find((item) => item.id === user.id)
      if (target) target.status = nextStatus
    })
    recordAudit(
      nextStatus === 'active' ? 'Activation utilisateur' : 'Désactivation utilisateur',
      'Utilisateur',
      user.id,
      user.status,
      nextStatus,
      'Changement de statut depuis la liste',
    )
    notify(`${user.name} est désormais ${nextStatus === 'active' ? 'actif' : 'inactif'}.`)
  }

  const remove = (user: User) => {
    if (user.id === currentUser?.id) {
      notify('Vous ne pouvez pas supprimer votre propre compte.', 'warning')
      return
    }
    if (
      user.role === 'Propriétaire' &&
      user.status === 'active' &&
      stats.activeOwners <= 1
    ) {
      notify('Il doit rester au moins un propriétaire actif.', 'warning')
      return
    }
    if (!window.confirm(`Supprimer le compte de ${user.name} ?`)) return
    updateDb((draft) => {
      draft.users = draft.users.filter((item) => item.id !== user.id)
    })
    recordAudit(
      'Suppression utilisateur',
      'Utilisateur',
      user.id,
      `${user.name} · ${user.role}`,
      '',
      'Suppression du compte',
    )
    notify('Le compte a été supprimé.')
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Administration"
        title="Utilisateurs"
        subtitle="Comptes, rôles et rattachement des chauffeurs à leur espace personnel."
        actions={
          <button type="button" onClick={openCreate} className="btn-primary-root">
            <FiUserPlus className="h-4 w-4" />
            Nouvel utilisateur
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Utilisateurs" value={formatNumber(stats.total)} icon={FiUsers} hint="Comptes enregistrés" />
        <StatCard label="Actifs" value={formatNumber(stats.active)} icon={FiUserCheck} hint="Peuvent se connecter" tone="success" />
        <StatCard label="Propriétaires" value={formatNumber(stats.owners)} icon={FiShield} hint="Accès complet" tone="primary" />
        <StatCard label="Comptes chauffeurs" value={formatNumber(stats.drivers)} icon={FiUsers} hint="Liés à un chauffeur" tone="warning" />
      </div>

      <div className="card-root">
        <div className="flex flex-col gap-3 border-b border-stroke/70 p-4 dark:border-[#2C303B] lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par nom, email ou rôle..."
              className="input-root pl-9"
            />
          </div>
          <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="input-root lg:w-52">
            <option value="all">Tous les rôles</option>
            {(Object.keys(roleLabels) as UserRole[]).map((role) => (
              <option key={role} value={role}>
                {roleLabels[role]}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucun utilisateur trouvé"
            description="Modifiez les filtres ou créez un nouveau compte."
            action={
              <button type="button" onClick={openCreate} className="btn-primary-root">
                <FiUserPlus className="h-4 w-4" />
                Nouvel utilisateur
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Utilisateur</th>
                  <th>Email</th>
                  <th>Rôle</th>
                  <th>Chauffeur lié</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => {
                  const driver = user.driverId ? getDriver(db, user.driverId) : undefined
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center bg-primary/10 text-xs font-bold text-primary">
                            {initials(user.name)}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-dark dark:text-white">{user.name}</p>
                            <p className="text-[11px] text-body dark:text-body-dark">
                              {user.id === currentUser?.id ? 'Vous' : 'Compte'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="text-xs text-body dark:text-body-dark">{user.email}</td>
                      <td>
                        <Badge tone={roleTones[user.role]}>{roleLabels[user.role]}</Badge>
                      </td>
                      <td className="text-xs text-body dark:text-body-dark">
                        {driver ? driverName(driver) : '—'}
                      </td>
                      <td>
                        <Badge tone={user.status === 'active' ? 'success' : 'neutral'}>
                          {user.status === 'active' ? 'Actif' : 'Inactif'}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => openEdit(user)} className="btn-icon" title="Modifier">
                            <FiEdit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStatus(user)}
                            className={`btn-icon ${
                              user.status === 'active'
                                ? 'hover:border-warning hover:text-warning'
                                : 'hover:border-success hover:text-success'
                            }`}
                            title={user.status === 'active' ? 'Désactiver' : 'Activer'}
                          >
                            {user.status === 'active' ? (
                              <FiUserX className="h-3.5 w-3.5" />
                            ) : (
                              <FiUserCheck className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(user)}
                            className="btn-icon hover:border-danger hover:text-danger"
                            title="Supprimer"
                          >
                            <FiTrash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <UserFormModal open={formOpen} onClose={() => setFormOpen(false)} user={editing} />
    </div>
  )
}
