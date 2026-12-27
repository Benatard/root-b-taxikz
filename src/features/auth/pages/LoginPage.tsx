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
} from 'react-icons/fi'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'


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

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Renseignez votre email et votre mot de passe.')
      return
    }

    setSubmitting(true)
    try {
      const user = await login(email, password, remember)
      notify(`Bienvenue ${user.name}.`)
      navigate(user.role === 'Chauffeur' ? '/app/mon-espace' : redirectTo, { replace: true })
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Connexion impossible.')
    } finally {
      setSubmitting(false)
    }
  }


  return (
    <div className="grid min-h-screen grid-cols-1 bg-white dark:bg-[#161B24] lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#13171F] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(74,108,247,0.4),transparent_45%),radial-gradient(circle_at_80%_80%,rgba(74,108,247,0.2),transparent_40%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.08)_1px,transparent_0)] bg-[size:26px_26px] [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />

        <div className="relative">
          <Link to="/" className="inline-flex">
            <img src="/logo-dark.png" alt="Root Taxikz, agence de transport" className="h-14 w-auto" />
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
        <div className="flex h-16 items-center justify-between gap-6 border-b border-stroke px-5 dark:border-[#353E4D] sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-body transition-colors hover:text-primary dark:text-body-dark"
          >
            <FiArrowLeft className="h-4 w-4" />
            Retour au site
          </Link>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-body dark:text-body-dark">
            <span className="h-1.5 w-1.5 rounded-full bg-success shadow-[0_0_8px_rgba(18,183,106,0.8)]" />
            connexion sécurisée
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <img src="/logo-light.png" alt="Root Taxikz, agence de transport" className="mb-8 h-14 w-auto dark:hidden lg:hidden" />
            <img src="/logo-dark.png" alt="" aria-hidden="true" className="mb-8 hidden h-14 w-auto dark:block lg:!hidden" />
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

            <p className="mt-6 text-center text-[11px] leading-relaxed text-body dark:text-body-dark">
              Pas encore de compte ? Demandez vos identifiants à l’administrateur de l’agence.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
