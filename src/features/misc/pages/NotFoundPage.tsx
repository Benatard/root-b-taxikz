import { FiArrowLeft, FiCompass } from 'react-icons/fi'
import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <span className="flex h-16 w-16 items-center justify-center bg-primary/10 text-primary">
        <FiCompass className="h-7 w-7" />
      </span>
      <p className="mt-5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">Erreur 404</p>
      <h1 className="mt-2 text-2xl font-extrabold text-black dark:text-white">Page introuvable</h1>
      <p className="mt-2 max-w-md text-sm text-body dark:text-body-dark">
        La page que vous cherchez n’existe pas ou a été déplacée.
      </p>
      <Link to="/app" className="btn-primary-root mt-6">
        <FiArrowLeft className="h-4 w-4" />
        Retour au tableau de bord
      </Link>
    </div>
  )
}
