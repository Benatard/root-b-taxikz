import guideText from '../../docs/GUIDE_UTILISATION_ROOTTAXIKZ.txt?raw'
import type { UserRole } from '../types'

export type AssistantSource = {
  section: number
  sectionTitle: string
  subheading?: string
  path?: string
}

export type AssistantReply = {
  answer: string
  sources: AssistantSource[]
  suggestions: string[]
}

type GuideBlock = {
  id: string
  section: number
  sectionTitle: string
  subheading?: string
  content: string
  path?: string
  titleTokens: string[]
  subheadingTokens: string[]
  contentTokens: string[]
  normalizedContent: string
}

type GuideSection = {
  number: number
  title: string
  content: string
  path?: string
  blocks: GuideBlock[]
}

type ScoredBlock = {
  block: GuideBlock
  score: number
}

type SocialIntent =
  | 'greeting'
  | 'thanks'
  | 'positive'
  | 'acknowledgement'
  | 'farewell'
  | 'wellbeing'
  | 'apology'
  | 'distress'
  | 'identity'
  | 'help'

const STOP_WORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'd', 'l', 'a', 'au', 'aux',
  'et', 'ou', 'en', 'dans', 'pour', 'par', 'sur', 'avec', 'sans', 'ce', 'cette',
  'ces', 'cet', 'mon', 'ma', 'mes', 'votre', 'vos', 'son', 'sa', 'ses', 'je',
  'j', 'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles', 'comment', 'pourquoi',
  'quand', 'quel', 'quelle', 'quels', 'quelles', 'est', 'sont', 'etre', 'avoir',
  'fait', 'faire', 'faut', 'ne', 'pas', 'plus', 'que', 'qui', 'quoi', 'dont',
  'si', 'comme', 'application', 'roottaxikz', 'root', 'taxikz', 'page', 'guide',
  'systeme', 'svp', 'stp', 'merci', 'bonjour', 'salut', 'bonsoir', 'hello',
  'coucou', 'hey', 'bjr', 'slt', 'bsr', 'cc', 'mrc', 'ouais', 'yep', 'voila',
  'cool', 'super', 'genial', 'genialissime', 'parfait', 'nickel', 'top', 'bravo',
  'excellent', 'impeccable', 'formidable', 'tres', 'bien', 'ok', 'okay', 'daccord',
  'pardon', 'desole', 'desolee', 'excuse', 'excuses',
])

const SYNONYMS: Record<string, string[]> = {
  chauffeur: ['chauffeurs', 'conducteur', 'conducteurs', 'driver', 'drivers', 'permis', 'telephone'],
  vehicule: ['vehicules', 'voiture', 'voitures', 'taxi', 'taxis', 'parc', 'plaque', 'immatriculation', 'chassis'],
  affectation: ['affectations', 'attribution', 'attribuer', 'assigner', 'assigned', 'echeance', 'echeances', 'loyer'],
  versement: ['versements', 'paiement', 'paiements', 'encaissement', 'encaisser', 'recette', 'receipt', 'recu', 'recus'],
  dette: ['dettes', 'impaye', 'impayes', 'retard', 'retards', 'reste', 'solde', 'echeance'],
  depense: ['depenses', 'achat', 'achats', 'carburant', 'charge', 'charges', 'sortie', 'sorties'],
  avance: ['avances', 'pret', 'prets', 'acompte', 'acomptes', 'remboursement', 'remboursements', 'rembourser'],
  tresorerie: ['caisse', 'solde', 'cloture', 'clotures', 'mouvement', 'mouvements', 'entree', 'entrees', 'sortie'],
  maintenance: ['panne', 'pannes', 'reparation', 'reparations', 'garage', 'mecanicien', 'immobilisation', 'breakdown'],
  kilometrage: ['kilometre', 'kilometres', 'km', 'odometre', 'vidange', 'entretien', 'entretiens', 'service'],
  document: ['documents', 'contrat', 'contrats', 'assurance', 'carte grise', 'permis', 'visite technique', 'fichier'],
  gps: ['position', 'positions', 'localisation', 'localiser', 'trajet', 'trajets', 'carte', 'coordonnees', 'partage'],
  partage: ['partager', 'gps', 'localisation', 'position', 'telephone'],
  notification: ['notifications', 'alerte', 'alertes', 'cloche', 'message', 'messages', 'lire'],
  utilisateur: ['utilisateurs', 'compte', 'comptes', 'user', 'users', 'role', 'roles', 'permission', 'permissions'],
  compte: ['connexion', 'connecter', 'identifiant', 'identifiants', 'utilisateur', 'motdepasse', 'session'],
  connexion: ['connecter', 'identifiant', 'compte', 'motdepasse', 'session', 'email'],
  motdepasse: ['password', 'connexion', 'identifiant', 'compte', 'session'],
  parametre: ['parametres', 'agence', 'devise', 'configuration', 'configurer', 'reglage', 'reglages'],
  sauvegarde: ['backup', 'sauvegarder', 'exporter', 'export', 'restaurer', 'restauration', 'reinitialiser'],
  restaurer: ['restauration', 'sauvegarde', 'backup', 'importer', 'import'],
  rapport: ['rapports', 'statistique', 'statistiques', 'export', 'csv', 'impression', 'periode'],
  statistique: ['rapport', 'statistiques', 'export', 'tableau'],
  erreur: ['probleme', 'problemes', 'panne', 'impossible', 'bloque', 'echec', 'bug', 'marche pas', 'fonctionne pas'],
  supprimer: ['suppression', 'effacer', 'retirer', 'desactiver'],
  creer: ['creation', 'ajouter', 'nouveau', 'nouvelle', 'enregistrer'],
  modifier: ['modification', 'changer', 'editer', 'mettre a jour'],
  imprimer: ['impression', 'print', 'recu', 'rapport', 'pdf'],
  exporter: ['export', 'csv', 'telecharger', 'backup'],
  assistant: ['aide', 'aider', 'ia', 'chatbot'],
  ia: ['assistant', 'aide', 'chatbot'],
  aide: ['assistant', 'aider', 'support'],
  audit: ['journal', 'historique', 'tracabilite'],
  restauration: ['restaurer', 'sauvegarde', 'import'],
  paiement: ['versement', 'encaisser', 'recu', 'recette'],
  echeance: ['due', 'loyer', 'paiement', 'date', 'retard'],
  panne: ['maintenance', 'reparation', 'garage', 'mecanicien', 'breakdown'],
  reparation: ['maintenance', 'panne', 'garage', 'mecanicien', 'breakdown'],
  vidange: ['entretien', 'kilometrage', 'maintenance', 'service'],
  assurance: ['document', 'carte grise', 'visite technique', 'echeance'],
  deployer: ['deploiement', 'installation', 'forge', 'mise en service'],
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
}

function socialKey(value: string): string {
  return normalize(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/(.)\1{2,}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function stem(word: string): string {
  if (word.length <= 4) return word

  const suffixes = [
    'issements', 'issement', 'ements', 'ement', 'ations', 'ation', 'issions',
    'ission', 'ances', 'ance', 'ences', 'ence', 'iques', 'ique', 'euses', 'euse',
    'ables', 'able', 'ibles', 'ible', 'er', 'ez', 'ant', 'ent', 'ons', 'es', 's',
  ]

  for (const suffix of suffixes) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 4) {
      return word.slice(0, -suffix.length)
    }
  }

  return word
}

function tokenize(value: string): string[] {
  return normalize(value)
    .split(/[^a-z0-9]+/)
    .map((word) => word.trim())
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
    .map(stem)
    .filter(Boolean)
}

const SYNONYM_TOKENS = new Map<string, Set<string>>()

Object.entries(SYNONYMS).forEach(([key, aliases]) => {
  const tokens = new Set<string>([stem(normalize(key))])
  aliases.forEach((alias) => tokenize(alias).forEach((token) => tokens.add(token)))

  tokens.forEach((token) => {
    const cluster = SYNONYM_TOKENS.get(token) ?? new Set<string>()
    tokens.forEach((value) => cluster.add(value))
    SYNONYM_TOKENS.set(token, cluster)
  })
})

function expandQueryTokens(value: string): string[] {
  const base = tokenize(value)
  const expanded = new Set(base)

  base.forEach((word) => {
    SYNONYM_TOKENS.get(word)?.forEach((token) => expanded.add(token))
  })

  return Array.from(expanded)
}

function editDistance(left: string, right: string): number {
  if (left === right) return 0
  if (Math.abs(left.length - right.length) > 2) return 3

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)

  for (let row = 1; row <= left.length; row += 1) {
    const current = [row]

    for (let col = 1; col <= right.length; col += 1) {
      const cost = left[row - 1] === right[col - 1] ? 0 : 1
      current[col] = Math.min(
        previous[col] + 1,
        current[col - 1] + 1,
        previous[col - 1] + cost,
      )
    }

    previous = current
  }

  return previous[right.length]
}

function tokensMatch(left: string, right: string): boolean {
  if (left === right) return true

  const shortest = Math.min(left.length, right.length)
  if (shortest < 5) return false
  if (left.startsWith(right) || right.startsWith(left)) return true

  if (shortest < 6 || Math.abs(left.length - right.length) > 2) return false
  if (left.slice(0, 2) !== right.slice(0, 2)) return false

  return editDistance(left, right) <= (shortest >= 9 ? 2 : 1)
}

function cleanSubheading(value?: string): string | undefined {
  return value?.replace(/^\d+\.\d+\s+/, '').trim() || undefined
}

function splitBlocks(section: {
  number: number
  title: string
  content: string
  path?: string
}): GuideBlock[] {
  const blocks: GuideBlock[] = []
  const lines = section.content.split(/\r?\n/)
  let subheading: string | undefined
  let currentLines: string[] = []
  let blockPath = section.path
  let blockIndex = 0

  const pushBlock = () => {
    const content = currentLines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
    if (!content) return

    blocks.push({
      id: `${section.number}-${blockIndex}`,
      section: section.number,
      sectionTitle: section.title,
      subheading,
      content,
      path: blockPath,
      titleTokens: tokenize(`${section.title} ${subheading ?? ''}`),
      subheadingTokens: subheading ? tokenize(subheading) : [],
      contentTokens: tokenize(content),
      normalizedContent: normalize(content),
    })
    blockIndex += 1
  }

  lines.forEach((rawLine) => {
    const line = rawLine.trimEnd()
    if (/^(Page|Menu|Accès)\s*:/.test(line)) {
      const pagePath = line.match(/^Page\s*:\s*(\S+)/)?.[1]
      if (pagePath) blockPath = pagePath
      return
    }

    const heading = line.trim().match(/^(\d+\.\d+)\s+(.+)$/)
    if (heading) {
      pushBlock()
      subheading = `${heading[1]} ${heading[2].trim()}`
      currentLines = []
      return
    }

    currentLines.push(line)
  })

  pushBlock()
  return blocks
}

function parseGuide(raw: string): GuideSection[] {
  const sections: GuideSection[] = []
  const pattern =
    /^-{80}\r?\n(\d+)\.\s+([^\r\n]+)\r?\n-{80}\r?\n([\s\S]*?)(?=^-{80}\r?\n\d+\.\s+[^\r\n]+\r?\n-{80}|^={80}\r?\nPARTIE|(?![\s\S]))/gm

  for (const match of raw.matchAll(pattern)) {
    const number = Number(match[1])
    const title = match[2].trim()
    const content = match[3].trim()
    const path = content.match(/^Page\s*:\s*(\S+)/m)?.[1]

    const section: GuideSection = {
      number,
      title,
      content,
      path,
      blocks: [],
    }
    section.blocks = splitBlocks(section)
    sections.push(section)
  }

  return sections
}

const guideSections = parseGuide(guideText)
const guideBlocks = guideSections.flatMap((section) => section.blocks)

function roleSuggestions(role?: UserRole): string[] {
  if (role === 'Chauffeur') {
    return [
      'Comment partager ma position GPS ?',
      'Comment consulter mes échéances ?',
      'Comment voir mes versements et reçus ?',
      'Que faire si le GPS reste hors ligne ?',
    ]
  }

  if (role === 'Gestionnaire') {
    return [
      'Comment enregistrer un versement ?',
      'Comment déclarer une panne ?',
      'Comment ajouter un relevé kilométrique ?',
      'Comment consulter les dettes ?',
    ]
  }

  return [
    'Comment créer un chauffeur ?',
    'Comment créer une affectation et générer les échéances ?',
    'Comment sauvegarder ou restaurer la base ?',
    'Comment créer un utilisateur Chauffeur ?',
  ]
}

function roleLabel(role?: UserRole): string {
  if (role === 'Chauffeur') return 'votre espace chauffeur'
  if (role === 'Gestionnaire') return 'la gestion quotidienne de l’agence'
  return 'les pages de gestion de l’agence'
}

function sourceFromBlock(block: GuideBlock): AssistantSource {
  return {
    section: block.section,
    sectionTitle: block.sectionTitle,
    subheading: block.subheading,
    path: block.path,
  }
}

function buildExcerpt(content: string): string {
  const trimmed = content.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trim()
  if (trimmed.length <= 2000) return trimmed
  return `${trimmed.slice(0, 2000).replace(/\s+\S*$/, '').trim()}…`
}

type QueryHint = {
  pattern: RegExp
  sections: number[]
  boost: number
  subheading?: RegExp
}

const QUERY_HINTS: QueryHint[] = [
  { pattern: /\b(connexion|connecter|session|identifiant|email|motdepasse|deconnecter)\b/, sections: [2], boost: 10, subheading: /se connecter|session|deconnecter|mot de passe|problemes/i },
  { pattern: /\b(motdepasse|password|oubli|oublie)\b/, sections: [2, 20, 23], boost: 6, subheading: /mot de passe|problemes|utilisateur/i },
  { pattern: /\b(role|roles|permission|permissions|acces|module|modules|proprietaire|gestionnaire)\b/, sections: [3], boost: 10 },
  { pattern: /\b(assistant|chatbot|aide)\b/, sections: [3], boost: 8, subheading: /assistant/i },
  { pattern: /\b(navigation|menu|barre|interface|theme|sombre|clair)\b/, sections: [4], boost: 8 },
  { pattern: /\b(tableau de bord|dashboard|synthese|alerte|graphique)\b/, sections: [5], boost: 8 },
  { pattern: /\b(chauffeur|chauffeurs|conducteur|conducteurs|driver|drivers|permis)\b/, sections: [6], boost: 8 },
  { pattern: /\b(chauffeur|chauffeurs|conducteur|conducteurs)\b/, sections: [6], boost: 4, subheading: /creer|modifier|fiche|desactiver|exporter/i },
  { pattern: /\b(vehicule|vehicules|voiture|voitures|taxi|taxis|parc|plaque|immatriculation|chassis)\b/, sections: [7], boost: 8 },
  { pattern: /\b(vehicule|vehicules|voiture|voitures)\b/, sections: [7], boost: 4, subheading: /creer|modifier|supprimer|fiche|exporter/i },
  { pattern: /\b(affectation|affectations|attribution|assigner|attribuer)\b/, sections: [8], boost: 9 },
  { pattern: /\b(creer|ajouter|nouvelle|nouveau)\b.*\baffectation\b|\baffectation\b.*\b(creer|ajouter|nouvelle|nouveau)\b/, sections: [8], boost: 20, subheading: /creer une affectation/i },
  { pattern: /\b(modifier|modification|changer)\b.*\baffectation\b|\baffectation\b.*\b(modifier|modification|changer)\b/, sections: [8], boost: 18, subheading: /modifier une affectation/i },
  { pattern: /\b(echeance|echeances|generer|loyer)\b/, sections: [8, 9, 10], boost: 5 },
  { pattern: /\b(generer|generation)\b/, sections: [8], boost: 5, subheading: /generation|generer/i },
  { pattern: /\b(versement|versements|paiement|paiements|encaisser|encaissement|recette|recu|recus)\b/, sections: [9], boost: 9 },
  { pattern: /\b(imprim\w*|impression|recu|recus|pdf)\b/, sections: [9], boost: 5, subheading: /imprimer|recu/i },
  { pattern: /\b(dette|dettes|impaye|impayes|retard|retards|reste)\b/, sections: [10], boost: 9 },
  { pattern: /\b(annuler|annulation|waived)\b/, sections: [10], boost: 5, subheading: /annuler/i },
  { pattern: /\b(depense|depenses|achat|achats|carburant|charge|charges)\b/, sections: [11], boost: 9 },
  { pattern: /\b(avance|avances|pret|prets|acompte|remboursement|rembourser)\b/, sections: [12], boost: 9 },
  { pattern: /\b(tresorerie|caisse|solde|cloture|cloturer|mouvement|mouvements|entree|sortie)\b/, sections: [13], boost: 9 },
  { pattern: /\b(cloturer|cloture)\b/, sections: [13], boost: 22, subheading: /cloturer/i },
  { pattern: /\b(maintenance|panne|pannes|reparation|reparations|garage|mecanicien|breakdown)\b/, sections: [14], boost: 9 },
  { pattern: /\b(declarer|declaration)\b/, sections: [14], boost: 5, subheading: /declarer/i },
  { pattern: /\b(kilometrage|kilometre|kilometres|km|odometre|vidange|entretien|entretiens)\b/, sections: [15], boost: 9 },
  { pattern: /\b(programmer|planifier)\b/, sections: [15], boost: 4, subheading: /programmer/i },
  { pattern: /\b(document|documents|contrat|contrats|assurance|carte grise|visite technique|fichier)\b/, sections: [16], boost: 9 },
  { pattern: /\b(gps|position|positions|localisation|localiser|partage|partager|carte|trajet|trajets|coordonnees)\b/, sections: [17], boost: 11 },
  { pattern: /\b(hors ligne|en ligne|online|offline|statut)\b/, sections: [17], boost: 5, subheading: /statuts|depannage/i },
  { pattern: /\b(rapport|rapports)\b/, sections: [17], boost: 4, subheading: /rapports gps/i },
  { pattern: /\b(notification|notifications|alerte|alertes|cloche|lire)\b/, sections: [18], boost: 9 },
  { pattern: /\b(marquer|lire|lue|lu)\b.*\bnotification\b|\bnotification\b.*\b(marquer|lire|lue|lu)\b/, sections: [18], boost: 20, subheading: /marquer comme lu/i },
  { pattern: /\b(espace chauffeur|mon espace|espace personnel)\b/, sections: [19], boost: 10 },
  { pattern: /\b(utilisateur|utilisateurs|compte|comptes|user|users)\b/, sections: [20], boost: 7 },
  { pattern: /\b(utilisateur|compte|user)\b.*\b(creer|ajouter|nouveau|nouvelle)\b|\b(creer|ajouter|nouveau|nouvelle)\b.*\b(utilisateur|compte|user)\b/, sections: [20], boost: 24, subheading: /creer/i },
  { pattern: /\b(creer|ajouter|modifier|desactiver|supprimer)\b/, sections: [20], boost: 3, subheading: /creer|modifier|desactiver|supprimer/i },
  { pattern: /\b(parametre|parametres|agence|devise|configuration|configurer|reglage|reglages)\b/, sections: [21], boost: 9 },
  { pattern: /\b(sauvegarde|backup|sauvegarder|restaurer|restauration|reinitialiser|reset)\b/, sections: [21], boost: 9 },
  { pattern: /\b(reinitialiser|reset)\b/, sections: [21], boost: 20, subheading: /reinitialiser/i },
  { pattern: /\b(audit|journal|historique|tracabilite)\b/, sections: [21], boost: 7 },
  { pattern: /\b(rapport|rapports|statistique|statistiques|periode|export|impression)\b/, sections: [22], boost: 8 },
  { pattern: /\b(erreur|probleme|problemes|bloque|bug|echec|impossible|marche pas|fonctionne pas)\b/, sections: [23], boost: 10 },
  { pattern: /\bgps\b/, sections: [23], boost: 5, subheading: /gps/i },
  { pattern: /\bgps\b.*\b(hors ligne|reste|offline)\b|\b(hors ligne|offline)\b.*\bgps\b/, sections: [23], boost: 20, subheading: /hors ligne/i },
  { pattern: /\b(supprimer|suppression)\b.*\bvehicule\b|\bvehicule\b.*\b(supprimer|suppression)\b/, sections: [23], boost: 8, subheading: /supprimer un vehicule/i },
  { pattern: /\b(faq|glossaire|question|questions|conseil|conseils)\b/, sections: [24], boost: 8 },
  { pattern: /\b(mise en service|forge|deploiement|deployer|installation|installer|checklist)\b/, sections: [25, 1], boost: 8 },
  { pattern: /\b(architecture|technique|limite|limites|synchronisation|donnees)\b/, sections: [1], boost: 7 },
]

function hintBoost(
  block: GuideBlock,
  normalizedQuestion: string,
  hints: QueryHint[],
): number {
  const normalizedSubheading = normalize(block.subheading ?? '')

  return hints.reduce((boost, hint) => {
    if (!hint.sections.includes(block.section)) return boost
    if (!hint.pattern.test(normalizedQuestion)) return boost
    if (hint.subheading && !hint.subheading.test(normalizedSubheading)) return boost
    return boost + hint.boost
  }, 0)
}

function matchScore(
  question: string,
  role: UserRole | undefined,
  previousSection?: number,
): ScoredBlock[] {
  const queryTokens = expandQueryTokens(question)
  const normalizedQuestion = normalize(question).trim()
  const sectionMatch = normalizedQuestion.match(/\b(?:section|chapitre)\s+(\d+)\b/)
  const pathMatch = normalizedQuestion.match(/\/app\/[a-z0-9/_-]+/)

  if (queryTokens.length === 0) return []

  return guideBlocks
    .map((block) => {
      let score = 0

      queryTokens.forEach((queryToken) => {
        if (block.titleTokens.some((titleToken) => tokensMatch(queryToken, titleToken))) {
          score += 9
        }

        if (
          block.subheadingTokens.some((subheadingToken) =>
            tokensMatch(queryToken, subheadingToken),
          )
        ) {
          score += 4
        }

        if (block.contentTokens.some((contentToken) => tokensMatch(queryToken, contentToken))) {
          score += 1
        }
      })

      if (normalizedQuestion.length >= 6 && block.normalizedContent.includes(normalizedQuestion)) {
        score += 12
      }

      if (sectionMatch && block.section === Number(sectionMatch[1])) {
        score += 24
      }

      if (pathMatch && block.path) {
        const blockPath = block.path.toLowerCase()
        const queryPath = pathMatch[0].replace(/\/+$/, '')
        if (
          blockPath === queryPath ||
          blockPath.startsWith(`${queryPath}/`) ||
          queryPath.startsWith(`${blockPath}/`)
        ) {
          score += 20
        }
      }

      if (score === 0) return { block, score: 0 }

      score += hintBoost(block, normalizedQuestion, QUERY_HINTS)

      if (role === 'Chauffeur') {
        if ([17, 18, 19].includes(block.section)) score += 12
        if ([2, 3, 23, 24].includes(block.section)) score += 3
      } else if (role === 'Gestionnaire') {
        if (block.section >= 5 && block.section <= 18) score += 3
        if ([22, 23, 24].includes(block.section)) score += 2
      }

      if (previousSection === block.section) {
        score += 2
      }

      return { block, score }
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
}

function relatedSuggestions(results: ScoredBlock[], role?: UserRole): string[] {
  const suggestions = new Set<string>()

  results.slice(0, 2).forEach((result) => {
    const label = cleanSubheading(result.block.subheading) ?? result.block.sectionTitle.toLowerCase()
    suggestions.add(`Que dit le guide sur « ${label} » ?`)
  })

  roleSuggestions(role).forEach((suggestion) => suggestions.add(suggestion))
  return Array.from(suggestions).slice(0, 4)
}

const SOCIAL_FILLERS = new Set([
  'a', 'au', 'aux', 'avec', 'avoir', 'ai', 'as', 'avons', 'avez', 'ont', 'etre',
  'beaucoup', 'c', 'ca', 'ce', 'cela', 'ceci', 'cet', 'cette', 'ces', 'comment',
  'd', 'dans', 'de', 'des', 'dire', 'du', 'elle', 'en', 'es', 'est', 'et', 'etes',
  'eux', 'fin', 'franchement', 'honnetement', 'il', 'j', 'je', 'juste', 'l', 'la',
  'le', 'les', 'leur', 'leurs', 'lui', 'm', 'ma', 'mais', 'me', 'mes', 'moi',
  'mon', 'n', 'ne', 'nos', 'notre', 'nous', 'on', 'ou', 'par', 'pas', 'plus',
  'pour', 'pourquoi', 'qu', 'que', 'qui', 'quoi', 's', 'se', 'serai', 'serais',
  'serait', 'simplement', 'sincerement', 'sommes', 'sont', 'suis', 'sur', 't',
  'ta', 'te', 'tes', 'toi', 'ton', 'tous', 'tout', 'toute', 'toutes', 'tres',
  'trop', 'tu', 'un', 'une', 'votre', 'vos', 'vraiment', 'vous', 'y', 'peux',
  'peut', 'pouvez', 'puis', 'veux', 'veut', 'voulez', 'voudrais', 'aimerais',
  'souhaite', 'souhaitez', 'trouve', 'trouves', 'trouvez', 'pense', 'penses',
  'pensez', 'crois', 'croit', 'croyez', 'application', 'roottaxikz', 'root',
  'taxikz', 'page', 'guide', 'systeme', 'app', 'logiciel', 'reponse', 'reponses',
  'retour', 'information', 'informations', 'explication', 'explications', 'temps',
  'patience', 'avance', 'repondu', 'idee', 'idees', 'monde', 'mea', 'tellement',
])

const SOCIAL_WORD_INTENTS: Record<string, SocialIntent> = {
  bonjour: 'greeting',
  salut: 'greeting',
  bonsoir: 'greeting',
  hello: 'greeting',
  coucou: 'greeting',
  hey: 'greeting',
  salutations: 'greeting',
  bjr: 'greeting',
  slt: 'greeting',
  bsr: 'greeting',
  cc: 'greeting',
  merci: 'thanks',
  mercis: 'thanks',
  thanks: 'thanks',
  remercie: 'thanks',
  infiniment: 'thanks',
  encore: 'thanks',
  mrc: 'thanks',
  cool: 'positive',
  super: 'positive',
  genial: 'positive',
  genialissime: 'positive',
  parfait: 'positive',
  nickel: 'positive',
  top: 'positive',
  bravo: 'positive',
  excellent: 'positive',
  impeccable: 'positive',
  formidable: 'positive',
  bon: 'positive',
  bonne: 'positive',
  content: 'positive',
  contente: 'positive',
  satisfait: 'positive',
  satisfaite: 'positive',
  gentil: 'positive',
  gentille: 'positive',
  gentils: 'positive',
  gentilles: 'positive',
  plait: 'positive',
  plaisent: 'positive',
  fallait: 'positive',
  joue: 'positive',
  ok: 'acknowledgement',
  okay: 'acknowledgement',
  daccord: 'acknowledgement',
  accord: 'acknowledgement',
  entendu: 'acknowledgement',
  compris: 'acknowledgement',
  recu: 'acknowledgement',
  oui: 'acknowledgement',
  ouais: 'acknowledgement',
  yep: 'acknowledgement',
  voila: 'acknowledgement',
  exact: 'acknowledgement',
  effectivement: 'acknowledgement',
  bien: 'acknowledgement',
  revoir: 'farewell',
  bientot: 'farewell',
  journee: 'farewell',
  soiree: 'farewell',
  nuit: 'farewell',
  week: 'farewell',
  end: 'farewell',
  bye: 'farewell',
  ciao: 'farewell',
  prochaine: 'farewell',
  continuation: 'farewell',
  soin: 'farewell',
  forme: 'wellbeing',
  roule: 'wellbeing',
  gaze: 'wellbeing',
  pardon: 'apology',
  desole: 'apology',
  desolee: 'apology',
  excuse: 'apology',
  excusez: 'apology',
  excuses: 'apology',
  culpa: 'apology',
  bloque: 'distress',
  bloquee: 'distress',
  coince: 'distress',
  coincee: 'distress',
  perdu: 'distress',
  perdue: 'distress',
  galere: 'distress',
  bug: 'distress',
  erreur: 'distress',
  probleme: 'distress',
  panne: 'distress',
  secours: 'distress',
  comprends: 'distress',
  comprend: 'distress',
  arrive: 'distress',
  nul: 'distress',
  bof: 'distress',
  robot: 'identity',
  ia: 'identity',
  humain: 'identity',
  humaine: 'identity',
  intelligence: 'identity',
  artificielle: 'identity',
  aide: 'help',
  aider: 'help',
  aidez: 'help',
  maider: 'help',
  besoin: 'help',
}

const SOCIAL_PRIORITY: readonly SocialIntent[] = [
  'distress',
  'apology',
  'identity',
  'thanks',
  'help',
  'wellbeing',
  'farewell',
  'positive',
  'acknowledgement',
  'greeting',
]

const SOCIAL_PATTERNS: Array<{ intent: SocialIntent; pattern: RegExp }> = [
  {
    intent: 'greeting',
    pattern:
      /^(bonjour|salut|bonsoir|hello|coucou|hey|bonjour tout le monde|salut tout le monde|bonjour a tous|salut a tous|salutations)$/,
  },
  {
    intent: 'thanks',
    pattern:
      /^(merci|merci beaucoup|merci infiniment|merci encore|encore merci|merci pour tout|merci pour votre aide|merci pour ton aide|mille mercis|merci a toi|merci a vous|merci a tous|thanks|thank you|ok merci|d accord merci|super merci|parfait merci|nickel merci|cool merci|genial merci|top merci)$/,
  },
  {
    intent: 'positive',
    pattern:
      /^(cool|super|genial|genialissime|parfait|nickel|nickel chrome|top|bravo|excellent|impeccable|formidable|tres bien|bien joue|ca marche|ca a marche|trop bien|pas mal|pas mal du tout|c est cool|c est super|c est bon|c est nickel|c est parfait|c est top|c est genial|c est gentil|c est pas mal|tu es gentil|vous etes gentils|je suis content|je suis contente|ca me plait|c est ce qu il me fallait)$/,
  },
  {
    intent: 'acknowledgement',
    pattern:
      /^(ok|okay|d accord|daccord|entendu|compris|compris merci|bien recu|recu|c est note|oui|exact|effectivement|bien)$/,
  },
  {
    intent: 'farewell',
    pattern:
      /^(au revoir|a bientot|a plus|a plus tard|a demain|a tout a l heure|bonne journee|bonne soiree|bonne nuit|bon week end|bonne fin de journee|bonne journee a vous|bonne soiree a vous|bye|ciao|a la prochaine|bonne continuation|prends soin de toi|prenez soin de vous|portez vous bien)$/,
  },
  {
    intent: 'wellbeing',
    pattern:
      /^(ca va|ca va bien|ca va toi|ca roule|ca gaze|je vais bien|comment ca va|comment vas tu|comment va tu|comment tu vas|tu vas bien|vous allez bien|comment allez vous|la forme|comment te sens tu|et toi|et vous|quoi de neuf)$/,
  },
  {
    intent: 'apology',
    pattern:
      /^(pardon|desole|desolee|je suis desole|je suis desolee|excuse moi|excusez moi|toutes mes excuses|mea culpa)$/,
  },
  {
    intent: 'distress',
    pattern:
      /^(je suis bloque|je suis bloquee|je n y arrive pas|je n arrive pas|j y arrive pas|j arrive pas|ca ne marche pas|ca marche pas|ca ne marche plus|ca ne fonctionne pas|ca bloque|ca bug|au secours|help|je ne comprends pas|je comprends pas|je ne comprends rien|je ne sais pas|je suis perdu|je suis perdue|je suis coince|je suis coincee|je galere|rien ne marche|bug|erreur|probleme|panne|c est nul|pas terrible|bof)$/,
  },
  {
    intent: 'identity',
    pattern:
      /^(qui es tu|tu es qui|t es qui|tu es un robot|t es un robot|tu es une ia|t es une ia|tu es une intelligence artificielle|es tu humain|tu es humain|t es humain|es tu une ia)$/,
  },
  {
    intent: 'help',
    pattern:
      /^(tu peux m aider|pouvez vous m aider|tu peux maider|aidez moi|aide moi|j ai besoin d aide|besoin d aide|un coup de main|besoin d un coup de main|peux tu m aider)$/,
  },
]

function detectSocialIntent(value: string): SocialIntent | null {
  const key = socialKey(value)
  const direct = SOCIAL_PATTERNS.find((entry) => entry.pattern.test(key))
  if (direct) return direct.intent

  const meaningful = key.split(' ').filter((word) => word && !SOCIAL_FILLERS.has(word))
  if (meaningful.length === 0 || meaningful.length > 4) return null

  const intents = new Set<SocialIntent>()

  for (const word of meaningful) {
    const intent = SOCIAL_WORD_INTENTS[word]
    if (!intent) return null
    intents.add(intent)
  }

  return SOCIAL_PRIORITY.find((intent) => intents.has(intent)) ?? null
}

function pick<T>(values: readonly T[]): T {
  return values[Math.floor(Math.random() * values.length)]
}

function socialReply(intent: SocialIntent, role?: UserRole): AssistantReply {
  const suggestions = roleSuggestions(role)

  if (intent === 'greeting') {
    return {
      answer: pick([
        'Bonjour !\n\nRavi de vous retrouver sur Root-Taxikz. Que puis-je faire pour vous aujourd’hui ?',
        `Bonjour !\n\nJe suis l’assistant Root-Taxikz. Je peux vous guider dans ${roleLabel(role)}. Posez-moi votre question.`,
        'Bonjour !\n\nComment puis-je vous aider aujourd’hui ?',
      ]),
      sources: [],
      suggestions,
    }
  }

  if (intent === 'thanks') {
    return {
      answer: pick([
        'Avec plaisir !\n\nContent que cela vous ait été utile. N’hésitez pas si vous avez une autre question.',
        'Je vous en prie.\n\nC’est toujours un plaisir de vous aider. Je reste disponible si besoin.',
        'Avec plaisir !\n\nSi vous avez besoin d’autre chose, je suis là.',
      ]),
      sources: [],
      suggestions,
    }
  }

  if (intent === 'positive') {
    return {
      answer: pick([
        'Content de vous servir !\n\nMerci pour votre retour. Si vous voulez, je peux aussi vous guider sur une autre page ou une autre procédure.',
        'Merci, ça me fait plaisir !\n\nQue puis-je faire pour vous ensuite ?',
        'Super !\n\nJe suis content que cela vous aide. Une autre question ?',
        'Ravi que cela vous convienne !\n\nOn continue ?',
      ]),
      sources: [],
      suggestions,
    }
  }

  if (intent === 'acknowledgement') {
    return {
      answer: pick([
        'Parfait, c’est noté.\n\nSi vous avez besoin d’autre chose, je reste disponible.',
        'Très bien.\n\nN’hésitez pas si une autre question vous vient.',
        'Entendu !\n\nJe suis là si besoin.',
      ]),
      sources: [],
      suggestions,
    }
  }

  if (intent === 'farewell') {
    return {
      answer: pick([
        'À bientôt !\n\nBonne continuation sur Root-Taxikz. N’hésitez pas à revenir si vous avez besoin d’aide.',
        'Au revoir !\n\nJe reste disponible pour vos prochaines questions.',
        'Bonne journée !\n\nÀ très bientôt sur Root-Taxikz.',
      ]),
      sources: [],
      suggestions,
    }
  }

  if (intent === 'wellbeing') {
    return {
      answer: pick([
        'Je vais très bien, merci !\n\nC’est gentil de demander. Je suis prêt à vous aider sur Root-Taxikz. Que puis-je faire pour vous ?',
        'Tout va bien, merci !\n\nToujours prêt à vous guider. Comment puis-je vous aider aujourd’hui ?',
      ]),
      sources: [],
      suggestions,
    }
  }

  if (intent === 'apology') {
    return {
      answer: pick([
        'Pas de souci !\n\nCela arrive à tout le monde. Dites-moi ce que vous cherchez et je vais vous aider.',
        'Aucun problème !\n\nOn reprend quand vous voulez. Quelle est votre question ?',
      ]),
      sources: [],
      suggestions,
    }
  }

  if (intent === 'distress') {
    return {
      answer: pick([
        'Je comprends.\n\nPour vous aider efficacement, décrivez-moi la page, l’action et le message affiché. Je vais vous guider pas à pas.',
        'Pas de panique, on va trouver ensemble.\n\nDites-moi sur quelle page vous êtes et ce qui se passe.',
      ]),
      sources: [],
      suggestions,
    }
  }

  if (intent === 'identity') {
    return {
      answer:
        'Je suis un assistant virtuel.\n\nJe ne suis pas une personne, mais je suis conçu pour vous répondre naturellement et vous guider dans Root-Taxikz à partir du guide utilisateur.',
      sources: [],
      suggestions,
    }
  }

  return {
    answer: pick([
      'Bien sûr !\n\nJe suis là pour ça. Dites-moi ce que vous voulez faire (créer, encaisser, modifier, imprimer, partager le GPS…) ou la page qui vous pose problème.',
      'Avec plaisir !\n\nExpliquez-moi votre besoin ou la page concernée, et je vous indique la procédure.',
    ]),
    sources: [],
    suggestions,
  }
}

function greetingReply(role?: UserRole): AssistantReply {
  return socialReply('greeting', role)
}

function capabilityReply(role?: UserRole): AssistantReply {
  return {
    answer:
      'Je peux vous aider à :\n' +
      '- trouver la bonne page pour une action ;\n' +
      '- dérouler une procédure étape par étape ;\n' +
      '- comprendre un statut, un rôle ou une permission ;\n' +
      '- diagnostiquer un problème courant ;\n' +
      '- retrouver les bons écrans pour les chauffeurs, véhicules, affectations, versements, dettes, dépenses, avances, trésorerie, maintenance, kilométrage, documents, GPS, notifications, utilisateurs et rapports.\n\n' +
      'Et bien sûr, je réponds aussi aux messages simples comme « bonjour », « merci » ou « cool ».\n\n' +
      'Je ne modifie aucune donnée : je vous guide dans le système.',
    sources: [],
    suggestions: roleSuggestions(role),
  }
}

function fallbackReply(role?: UserRole): AssistantReply {
  return {
    answer:
      'Je n’ai pas trouvé de passage assez précis dans le guide utilisateur. ' +
      'Reformulez avec l’action et la page concernée, par exemple : « créer un chauffeur », ' +
      '« enregistrer un versement », « partager la position GPS » ou « restaurer une sauvegarde ».',
    sources: [],
    suggestions: roleSuggestions(role),
  }
}

function buildLead(question: string): string {
  const normalized = normalize(question)

  if (
    /\b(erreur|probleme|panne|impossible|bloque|echec|bug|fonctionne pas|marche pas|arrive pas|coince|perdu|galere)\b/.test(
      normalized,
    )
  ) {
    return 'Je comprends. Voici les points à vérifier et la procédure de référence.\n\n'
  }

  if (
    /^(ou|a quel endroit)\b/.test(normalized) ||
    /\bou (se trouve|trouver|est)\b/.test(normalized)
  ) {
    return 'Voici où trouver cette fonction dans l’application.\n\n'
  }

  if (/\b(comment|procedure|etapes|etape|faire)\b/.test(normalized)) {
    return 'Voici la procédure à suivre.\n\n'
  }

  if (/^pourquoi\b/.test(normalized)) {
    return 'Voici l’explication et les règles associées.\n\n'
  }

  if (/^quand\b/.test(normalized)) {
    return 'Voici quand et dans quel cas utiliser cette fonction.\n\n'
  }

  if (/\b(qui|role|permission|droit|acces)\b/.test(normalized)) {
    return 'Voici les règles et le rôle concernés.\n\n'
  }

  return ''
}

export function askAssistant(
  question: string,
  options: { role?: UserRole; previousSection?: number } = {},
): AssistantReply {
  const trimmed = question.trim()
  if (!trimmed) return fallbackReply(options.role)

  const socialIntent = detectSocialIntent(trimmed)
  if (socialIntent) return socialReply(socialIntent, options.role)

  let workingQuestion = trimmed
  const greetingPrefix = workingQuestion.match(
    /^(bonjour|salut|bonsoir|hello|coucou|hey)\b[\s,!.;:?…-]*/i,
  )

  if (greetingPrefix) {
    const rest = workingQuestion.slice(greetingPrefix[0].length).trim()
    if (rest) {
      const restIntent = detectSocialIntent(rest)
      if (restIntent) return socialReply(restIntent, options.role)
      workingQuestion = rest
    }
  }

  const capabilityKey = socialKey(workingQuestion)

  if (
    /\b(qui es tu|que peux tu|que sais tu faire|tu fais quoi|comment tu fonctionnes|tu fonctionnes comment|comment fonctionnes tu|tes capacites|tes fonctions|ton role|tu sers a quoi)\b/.test(
      capabilityKey,
    )
  ) {
    return capabilityReply(options.role)
  }

  const results = matchScore(workingQuestion, options.role, options.previousSection)

  if (results.length === 0 || results[0].score < 5) {
    return fallbackReply(options.role)
  }

  const topResults = results
    .filter((result, index, all) => {
      if (index === 0) return true
      if (index >= 2) return false
      return result.score >= all[0].score * 0.72 && result.block.id !== all[0].block.id
    })
    .slice(0, 2)

  const [top] = topResults
  const heading =
    cleanSubheading(top.block.subheading) ??
    `${top.block.sectionTitle.charAt(0)}${top.block.sectionTitle.slice(1).toLowerCase()}`
  const confidenceNote =
    top.score < 12 ? 'Voici la section la plus proche dans le guide.\n\n' : ''
  const related =
    topResults[1] && topResults[1].block.id !== top.block.id
      ? `\n\nVoir aussi : ${cleanSubheading(topResults[1].block.subheading) ?? topResults[1].block.sectionTitle}.`
      : ''
  const lead = buildLead(workingQuestion)

  return {
    answer: `${heading}\n\n${confidenceNote}${lead}${buildExcerpt(top.block.content)}${related}`,
    sources: topResults.map((result) => sourceFromBlock(result.block)),
    suggestions: relatedSuggestions(topResults, options.role),
  }
}

export function assistantWelcome(role?: UserRole): AssistantReply {
  return greetingReply(role)
}

export function assistantGuideInfo(): { sections: number; blocks: number } {
  return {
    sections: guideSections.length,
    blocks: guideBlocks.length,
  }
}
