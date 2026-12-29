interface SplashScreenProps {
  title?: string
  subtitle?: string
}

/**
 * Écran de chargement : l'épingle du logo se pose, une onde de localisation
 * s'en échappe, et une barre de progression indéterminée défile dessous.
 * Même rendu que le pré-chargement inline d'index.html (classes .splash-*).
 */
export default function SplashScreen({
  title = 'connexion à forge console…',
  subtitle = 'Chargement des données de l’agence.',
}: SplashScreenProps) {
  return (
    <div className="splash-root" role="status" aria-live="polite">
      <div className="splash-stage">
        <span className="splash-wave" />
        <span className="splash-wave splash-wave-late" />
        <img src="/favicon.svg" alt="" className="splash-pin" width={72} height={72} />
        <span className="splash-shadow" />
      </div>
      <p className="splash-brand">
        Root <span>Taxikz</span>
      </p>
      <div className="splash-bar">
        <span />
      </div>
      <p className="splash-title">{title}</p>
      <p className="splash-subtitle">{subtitle}</p>
    </div>
  )
}
