import {
  FiArrowRight,
  FiBarChart2,
  FiCheckCircle,
  FiCreditCard,
  FiLock,
  FiMail,
  FiMapPin,
  FiMoon,
  FiPhone,
  FiShield,
  FiSun,
  FiTool,
  FiTruck,
  FiUsers,
} from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { useData } from '../../../app/DataProvider'
import { useTheme } from '../../../app/ThemeProvider'
import { getDashboardStats, vehicleLabel, vehicleStatusLabels } from '../../../lib/domain'
import { getRoleConfig } from '../../../lib/permissions'
import type { UserRole } from '../../../types'

const roleShowcase: UserRole[] = ['Propriétaire', 'Gestionnaire', 'Chauffeur']

export default function LandingPage() {
  const { db, currentUser } = useData()
  const { theme, toggleTheme } = useTheme()
  const stats = getDashboardStats(db)

  const featuredVehicles = db.vehicles.slice(0, 4)
  // Les données ne sont chargées qu'après connexion : un visiteur verrait des
  // « 0 » partout. On montre alors les fonctionnalités au lieu des chiffres.
  const hasData = db.vehicles.length > 0

  return (
    <div className="min-h-screen bg-white text-dark dark:bg-[#161B24] dark:text-white">
      <header className="sticky top-0 z-40 border-b border-stroke/70 bg-white/90 backdrop-blur-md dark:border-[#353E4D] dark:bg-[#161B24]/90">
        <div className="page-container flex h-[76px] items-center justify-between gap-4">
          <Link to="/" className="flex items-center">
            <img src="/logo-light.png" alt="Root Taxikz, agence de transport" className="h-12 w-auto dark:hidden" />
            <img src="/logo-dark.png" alt="Root Taxikz, agence de transport" className="hidden h-12 w-auto dark:block" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-semibold text-body dark:text-body-dark md:flex">
            {hasData && (
              <a href="#parc" className="transition-colors hover:text-primary">
                Notre parc
              </a>
            )}
            <a href="#services" className="transition-colors hover:text-primary">
              Services
            </a>
            <a href="#espaces" className="transition-colors hover:text-primary">
              Espaces par rôle
            </a>
            <a href="#contact" className="transition-colors hover:text-primary">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="btn-icon"
              aria-label="Basculer le thème"
            >
              {theme === 'dark' ? <FiSun className="h-4 w-4" /> : <FiMoon className="h-4 w-4" />}
            </button>
            <Link to={currentUser ? '/app' : '/connexion'} className="btn-primary-root h-10 py-0">
              <FiLock className="h-4 w-4" />
              <span className="hidden sm:inline">
                {currentUser ? 'Mon espace' : 'Espace de gestion'}
              </span>
              <span className="sm:hidden">{currentUser ? 'Espace' : 'Connexion'}</span>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-[#13171F]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(74,108,247,0.35),transparent_45%),radial-gradient(circle_at_85%_70%,rgba(74,108,247,0.18),transparent_40%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.08)_1px,transparent_0)] bg-[size:26px_26px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />

          <div className="page-container relative grid grid-cols-1 gap-12 py-16 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
            <div>
              <span className="inline-flex items-center gap-2 font-mono text-xs text-primary-light">
                <span className="h-1.5 w-1.5 rounded-full bg-success shadow-[0_0_8px_rgba(18,183,106,0.8)]" />
                transport & taxis · gestion centralisée · kolwezi
              </span>
              <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[56px]">
                Votre agence de transport,{' '}
                <span className="text-primary-light">sous contrôle total.</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
                {db.company.legalName} centralise ses véhicules, ses chauffeurs, ses affectations et
                ses versements dans un seul espace. Suivez les recettes, les dettes et l’état du parc
                en temps réel.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={hasData ? '#parc' : '#services'}
                  className="inline-flex items-center gap-2 bg-primary px-5 py-3 text-sm font-semibold text-white shadow-btn transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-dark"
                >
                  {hasData ? 'Découvrir notre parc' : 'Découvrir nos services'}
                  <FiArrowRight className="h-4 w-4" />
                </a>
                <Link
                  to={currentUser ? '/app' : '/connexion'}
                  className="inline-flex items-center gap-2 border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  <FiLock className="h-4 w-4" />
                  {currentUser ? 'Ouvrir mon espace' : 'Accéder à la gestion'}
                </Link>
              </div>

              {hasData && (
              <div className="mt-10 grid max-w-lg grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Véhicules', value: stats.vehiclesTotal },
                  { label: 'Chauffeurs', value: db.drivers.length },
                  { label: 'Affectations', value: stats.activeAssignments },
                  { label: 'Versements du mois', value: stats.revenueMonth },
                ].map((item) => (
                  <div key={item.label} className="border border-white/10 bg-white/5 px-4 py-3">
                    <p className="text-xl font-extrabold text-white">
                      {new Intl.NumberFormat('fr-FR').format(item.value)}
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-white/50">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
              )}
            </div>

            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div className="absolute -right-6 -top-6 h-24 w-24 border border-primary/30 bg-primary/10" />
              <div className="absolute -bottom-6 -left-6 h-20 w-20 border border-white/10 bg-white/5" />

              <div className="relative border border-primary/40 bg-[#1B2029] p-5 shadow-glow">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-white/40">
                      État du parc
                    </p>
                    <p className="mt-1 text-sm font-bold text-white">
                      {hasData ? 'Aperçu en temps réel' : 'Tout votre parc, en un coup d’œil'}
                    </p>
                  </div>
                  {hasData && (
                    <span className="badge-root bg-success/15 text-success">
                      <span className="h-1.5 w-1.5 rounded-full bg-success" />
                      À jour
                    </span>
                  )}
                </div>

                {!hasData && (
                  <ul className="mt-4 space-y-2">
                    {[
                      { title: 'Versements du jour', text: 'On coche, on valide la journée, les reçus sont prêts.' },
                      { title: 'Dettes calculées', text: 'Chaque retard est suivi par chauffeur, sans calcul à la main.' },
                      { title: 'Caisse clôturée', text: 'Fond de caisse, entrées, sorties et écart chaque soir.' },
                      { title: 'Alertes', text: 'Documents qui expirent, pannes, entretiens à prévoir.' },
                    ].map((item) => (
                      <li key={item.title} className="flex items-start gap-3 border border-white/10 bg-white/[0.03] px-3 py-2.5">
                        <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center bg-primary/15 text-primary-light">
                          <FiCheckCircle className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-white">{item.title}</span>
                          <span className="block text-[11px] leading-relaxed text-white/50">{item.text}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 space-y-2">
                  {featuredVehicles.map((vehicle) => (
                    <div
                      key={vehicle.id}
                      className="flex items-center gap-3 border border-white/10 bg-white/[0.03] px-3 py-2.5"
                    >
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-primary/15 text-primary-light">
                        <FiTruck className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {vehicleLabel(vehicle)}
                        </p>
                        <p className="text-[10px] text-white/40">{vehicle.type}</p>
                      </div>
                      <span className="badge-root bg-white/10 text-white/70">
                        {vehicleStatusLabels[vehicle.status]}
                      </span>
                    </div>
                  ))}
                </div>

                {hasData && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="border border-warning/25 bg-warning/10 p-3">
                    <p className="text-lg font-extrabold text-warning">
                      {new Intl.NumberFormat('fr-FR').format(stats.totalDebt)}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-warning/80">
                      Dettes (FC)
                    </p>
                  </div>
                  <div className="border border-primary/25 bg-primary/10 p-3">
                    <p className="text-lg font-extrabold text-primary-light">
                      {stats.collectionRate}%
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-primary-light/80">
                      Taux de recouvrement
                    </p>
                  </div>
                </div>

                )}

                {hasData && (
                  <p className="mt-4 text-center text-[10px] text-white/30">
                    Données de l’agence · {db.company.name}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {hasData && (
        <section id="parc" className="page-container py-16 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow-root">Notre parc</span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Des véhicules suivis au quotidien
            </h2>
            <p className="mt-3 text-sm text-body dark:text-body-dark">
              Chaque véhicule possède sa fiche, ses documents, son kilométrage et son historique
              d’affectation et de maintenance.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featuredVehicles.map((vehicle) => (
              <div
                key={vehicle.id}
                className="card-root group p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40"
              >
                <span className="flex h-11 w-11 items-center justify-center bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                  <FiTruck className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-extrabold">{vehicleLabel(vehicle)}</h3>
                <p className="mt-1 text-xs text-body dark:text-body-dark">
                  {vehicle.type} · {vehicle.seats} places · {vehicle.year}
                </p>
                <p className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                  {vehicleStatusLabels[vehicle.status]}
                </p>
              </div>
            ))}
          </div>
        </section>
        )}

        <section
          id="services"
          className="border-y border-stroke/70 bg-[#f6f7fb] dark:border-[#353E4D] dark:bg-[#171C26]"
        >
          <div className="page-container py-16 sm:py-20">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
              <div>
                <span className="eyebrow-root">Notre engagement</span>
                <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Une agence organisée, des comptes clairs
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-body dark:text-body-dark">
                  Chaque affectation définit un montant et une fréquence de versement. Le système
                  génère les échéances, calcule les soldes et conserve l’historique complet des
                  opérations.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a href="#contact" className="btn-outline-root">
                    Nous contacter
                  </a>
                  <Link to={currentUser ? '/app' : '/connexion'} className="btn-ghost-root">
                    <FiLock className="h-4 w-4" />
                    Espace réservé
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  {
                    icon: FiCreditCard,
                    title: 'Versements traçables',
                    text: 'Chaque encaissement génère un reçu numéroté et met à jour le solde.',
                  },
                  {
                    icon: FiUsers,
                    title: 'Chauffeurs suivis',
                    text: 'Permis, statuts, affectations et historique de paiement centralisés.',
                  },
                  {
                    icon: FiTool,
                    title: 'Maintenance maîtrisée',
                    text: 'Pannes, réparations, kilométrage et entretiens programmés.',
                  },
                  {
                    icon: FiBarChart2,
                    title: 'Rapports fiables',
                    text: 'Recettes, dépenses, dettes et trésorerie calculées sur les opérations réelles.',
                  },
                ].map(({ icon: Icon, title, text }) => (
                  <div key={title} className="card-root p-5">
                    <span className="flex h-10 w-10 items-center justify-center bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-sm font-extrabold">{title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">
                      {text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="espaces" className="page-container py-16 sm:py-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <span className="eyebrow-root">Espace de gestion</span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Un accès adapté à chaque rôle
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-body dark:text-body-dark">
                Le propriétaire gère l’ensemble. Le gestionnaire encaisse les versements et saisit
                les dépenses autorisées. Le chauffeur consulte son véhicule, ses conditions, ses
                dettes et ses reçus.
              </p>
              <Link to="/connexion" className="btn-primary-root mt-6">
                <FiLock className="h-4 w-4" />
                Se connecter
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {roleShowcase.map((role) => {
                const config = getRoleConfig(role)
                return (
                  <div key={role} className="card-root p-5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center bg-primary/10 text-primary">
                        <FiUsers className="h-4 w-4" />
                      </span>
                      <p className="text-sm font-extrabold">{config.label}</p>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-body dark:text-body-dark">
                      {config.description}
                    </p>
                    <p className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                      {config.modules.length} modules accessibles
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section id="contact" className="bg-[#13171F]">
          <div className="page-container py-16 sm:py-20">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-2 border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-white">
                  <FiMapPin className="h-3.5 w-3.5" />
                  Passez nous voir
                </span>
                <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Votre agence de transport de proximité
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/60">
                  Une question sur un véhicule, une affectation ou un versement ? Contactez-nous ou
                  rendez-nous visite : notre équipe vous accompagne.
                </p>

                <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <a
                    href={`tel:${db.company.phone.replace(/\s/g, '')}`}
                    className="flex items-start gap-3 border border-white/10 bg-white/5 p-4 transition-colors hover:bg-white/10"
                  >
                    <FiPhone className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary-light" />
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-white/40">
                        Téléphone
                      </p>
                      <p className="mt-1 text-sm font-semibold text-white">{db.company.phone}</p>
                    </div>
                  </a>
                  <a
                    href={`mailto:${db.company.email}`}
                    className="flex items-start gap-3 border border-white/10 bg-white/5 p-4 transition-colors hover:bg-white/10"
                  >
                    <FiMail className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary-light" />
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-white/40">
                        Email
                      </p>
                      <p className="mt-1 break-all text-sm font-semibold text-white">
                        {db.company.email}
                      </p>
                    </div>
                  </a>
                  <div className="flex items-start gap-3 border border-white/10 bg-white/5 p-4 sm:col-span-2">
                    <FiMapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary-light" />
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-white/40">
                        Adresse
                      </p>
                      <p className="mt-1 text-sm font-semibold text-white">{db.company.address}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border border-white/10 bg-white/5 p-6">
                <div className="flex items-center gap-2 text-white">
                  <FiShield className="h-5 w-5 text-primary-light" />
                  <p className="text-sm font-extrabold">La gestion, en toute sécurité</p>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-white/55">
                  L’espace de gestion est protégé par une connexion. Chaque utilisateur ne voit que
                  les modules autorisés par son rôle, et les opérations sensibles sont journalisées.
                </p>
                <ul className="mt-5 space-y-3">
                  {[
                    'Connexion par compte utilisateur',
                    'Navigation filtrée selon le rôle',
                    'Journal d’audit des actions sensibles',
                    'Sauvegarde et export des données',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-xs text-white/70">
                      <FiCheckCircle className="h-4 w-4 flex-shrink-0 text-success" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  to={currentUser ? '/app' : '/connexion'}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 bg-white px-5 py-3 text-sm font-semibold text-[#0B0E13] transition-colors hover:bg-primary hover:text-white"
                >
                  {currentUser ? 'Ouvrir mon espace' : 'Se connecter à mon espace'}
                  <FiArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-white/10 bg-[#0E131E]">
          <div className="page-container flex flex-col gap-4 py-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {new Date().getFullYear()} {db.company.legalName} · {db.company.currency}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <FiMapPin className="h-3.5 w-3.5" />
                {db.company.address}
              </span>
              <Link to="/connexion" className="font-semibold text-white/70 hover:text-white">
                Espace de gestion
              </Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  )
}
