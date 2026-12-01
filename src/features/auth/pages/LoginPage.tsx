import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  FiArrowLeft,
  FiCheckCircle,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiShield,
  FiTruck,
  FiUser,
} from 'react-icons/fi'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'

const demoAccounts = [
  { label: 'Propriétaire', email: 'admin@roottaxi.cd', password: 'admin' },
  { label: 'Gestionnaire', email: 'gestion@roottaxi.cd', password: 'gestion' },
  { label: 'Chauffeur', email: 'chauffeur@roottaxi.cd', password: 'chauffeur' },
]

export default function LoginPage() {
  const { currentUser, login } = useData()
  const { notify } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fromState = (location.state as { from?: unknown } | null)?.from
  const redirectTo =
    typeof fromState === 'string' && fromState.startsWith('/app') ? fromState : '/app'

  if (currentUser) {
    return (
      <Navigate to={currentUser.role === 'Chauffeur' ? '/app/mon-espace' : redirectTo} replace />
    )
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Renseignez votre email et votre mot de passe.')
      return
    }

    setSubmitting(true)
    try {
      const user = login(email, password, remember)
      notify(`Bienvenue ${user.name}.`)
      navigate(user.role === 'Chauffeur' ? '/app/mon-espace' : redirectTo, { replace: true })
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Connexion impossible.')
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemoAccount = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail)
    setPassword(demoPassword)
    setError('')
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white dark:bg-[#121723] lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#121723] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(74,108,247,0.4),transparent_45%),radial-gradient(circle_at_80%_80%,rgba(74,108,247,0.2),transparent_40%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.08)_1px,transparent_0)] bg-[size:26px_26px] [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />

        <div className="relative">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center bg-primary text-white shadow-btn">
              <FiTruck className="h-5 w-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-white">
                ROOT-TAXIKZ
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-primary-light">
                Agence de transport
              </span>
            </span>
          </Link>

          <h2 className="mt-16 max-w-md text-3xl font-extrabold leading-tight tracking-tight text-white xl:text-4xl">
            Pilotez votre agence, véhicule par véhicule.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">
            Connectez-vous pour suivre les affectations, les versements, les dettes, les dépenses et
            l’état de votre parc automobile.
          </p>

          <ul className="mt-8 space-y-3">
            {[
              'Un accès filtré selon les responsabilités de chaque compte',
              'Chaque versement génère un reçu traçable',
              'Les opérations sensibles sont journalisées',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-white/70">
                <FiCheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-3 border border-white/10 bg-white/5 p-4">
          <FiShield className="h-5 w-5 flex-shrink-0 text-primary-light" />
          <p className="text-xs leading-relaxed text-white/55">
            Les permissions sont appliquées à la navigation, aux pages et aux actions métier.
          </p>
        </div>
      </aside>

      <main className="flex flex-col">
        <div className="flex items-center justify-between border-b border-stroke/70 px-5 py-4 dark:border-[#2C303B] sm:px-8 lg:justify-end">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-body transition-colors hover:text-primary dark:text-body-dark"
          >
            <FiArrowLeft className="h-4 w-4" />
            Retour au site
          </Link>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-body dark:text-body-dark">
            Connexion sécurisée
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <span className="eyebrow-root">Espace privé</span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-black dark:text-white sm:text-3xl">
              Connexion à votre compte
            </h1>
            <p className="mt-2 text-sm text-body dark:text-body-dark">
              Utilisez les identifiants fournis par votre administrateur.
            </p>

            <form onSubmit={onSubmit} className="mt-7 space-y-5">
              <div>
                <label className="label-root" htmlFor="login-email">
                  Adresse email
                </label>
                <div className="relative">
                  <FiMail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    className="input-root pl-10"
                    placeholder="vous@roottaxi.cd"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="label-root" htmlFor="login-password">
                  Mot de passe
                </label>
                <div className="relative">
                  <FiLock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="input-root px-10"
                    placeholder="Votre mot de passe"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-body transition-colors hover:text-primary"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  >
                    {showPassword ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-body dark:text-body-dark">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Rester connecté sur cet appareil
              </label>

              {error && (
                <div className="border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-medium text-danger">
                  {error}
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn-primary-root w-full py-3">
                <FiLock className="h-4 w-4" />
                {submitting ? 'Connexion...' : 'Se connecter'}
              </button>
            </form>

            <div className="mt-8 border border-stroke/70 dark:border-[#2C303B]">
              <div className="flex items-center gap-2 border-b border-stroke/70 px-4 py-3 dark:border-[#2C303B]">
                <FiUser className="h-4 w-4 text-primary" />
                <p className="text-xs font-bold uppercase tracking-widest text-body dark:text-body-dark">
                  Comptes de démonstration
                </p>
              </div>
              <div className="grid grid-cols-1 gap-1 p-2 sm:grid-cols-3">
                {demoAccounts.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => fillDemoAccount(account.email, account.password)}
                    className="flex flex-col items-start gap-0.5 px-3 py-2 text-left transition-colors hover:bg-primary/5"
                  >
                    <span className="text-[11px] font-bold text-dark dark:text-white">
                      {account.label}
                    </span>
                    <span className="text-[10px] text-body dark:text-body-dark">
                      {account.email} · {account.password}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-4 text-center text-[11px] leading-relaxed text-body dark:text-body-dark">
              Les comptes de démonstration sont stockés localement. En production, l’authentification
              doit être assurée côté serveur.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
