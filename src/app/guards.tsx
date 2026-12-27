import { FiArrowLeft, FiLock } from 'react-icons/fi'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useData } from './DataProvider'
import { canAccessModule, moduleInfo } from '../lib/permissions'
import type { ModuleKey } from '../lib/permissions'

export function RequireAuth() {
  const { currentUser } = useData()
  const location = useLocation()

  if (!currentUser) {
    return <Navigate to="/connexion" state={{ from: location.pathname }} replace />
  }

  return <Outlet />
}

export function RequireModule({ module, children }: { module: ModuleKey; children: ReactNode }) {
  const { currentUser } = useData()

  if (!currentUser) {
    return <Navigate to="/connexion" replace />
  }

  if (!canAccessModule(currentUser.role, module)) {
    return <AccessDenied module={module} />
  }

  return <>{children}</>
}

export function AccessDenied({ module }: { module: ModuleKey }) {
  return (
    <div className="reveal flex min-h-[55vh] flex-col items-center justify-center px-4 text-center">
      <span className="flex h-14 w-14 items-center justify-center bg-danger/10 text-danger">
        <FiLock className="h-6 w-6" />
      </span>
      <p className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-danger">
        Accès restreint
      </p>
      <h1 className="mt-2 text-xl font-extrabold text-black dark:text-white">
        Module non autorisé
      </h1>
      <p className="mt-2 max-w-md text-sm text-body dark:text-body-dark">
        Votre rôle ne permet pas d’accéder au module « {moduleInfo[module].label} ». Contactez un
        administrateur si vous pensez qu’il s’agit d’une erreur.
      </p>
      <Link to="/app" className="btn-primary-root mt-6">
        <FiArrowLeft className="h-4 w-4" />
        Retour au tableau de bord
      </Link>
    </div>
  )
}
