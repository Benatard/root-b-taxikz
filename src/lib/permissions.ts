import type { UserRole } from '../types'

export type ModuleKey =
  | 'dashboard'
  | 'drivers'
  | 'vehicles'
  | 'gps'
  | 'assignments'
  | 'payments'
  | 'debts'
  | 'expenses'
  | 'advances'
  | 'maintenance'
  | 'mileage'
  | 'documents'
  | 'treasury'
  | 'reports'
  | 'notifications'
  | 'users'
  | 'settings'
  | 'account'
  | 'assistant'
  | 'driverSpace'

export type ActionKey =
  | 'drivers.manage'
  | 'vehicles.manage'
  | 'gps.share'
  | 'assignments.manage'
  | 'payments.record'
  | 'payments.cancel'
  | 'debts.manage'
  | 'expenses.manage'
  | 'advances.manage'
  | 'maintenance.manage'
  | 'breakdown.report'
  | 'mileage.manage'
  | 'documents.manage'
  | 'treasury.manage'
  | 'reports.view'
  | 'users.manage'
  | 'settings.manage'
  | 'data.reset'

export interface ModuleInfo {
  label: string
  description: string
}

export const moduleInfo: Record<ModuleKey, ModuleInfo> = {
  dashboard: {
    label: 'Tableau de bord',
    description: "Vue d'ensemble des véhicules, chauffeurs, versements et alertes.",
  },
  drivers: {
    label: 'Chauffeurs',
    description: 'Fiches, permis, statuts et historiques des chauffeurs.',
  },
  vehicles: {
    label: 'Véhicules',
    description: 'Parc automobile, documents et état des véhicules.',
  },
  gps: {
    label: 'Suivi GPS',
    description: 'Carte live, dernières positions et rapports de trajets des véhicules.',
  },
  assignments: {
    label: 'Affectations',
    description: 'Attribution des véhicules et conditions de versement.',
  },
  payments: {
    label: 'Versements',
    description: 'Encaissements des chauffeurs, reçus et historique.',
  },
  debts: {
    label: 'Dettes & impayés',
    description: 'Échéances en retard, paiements partiels et relevés.',
  },
  expenses: {
    label: 'Dépenses',
    description: "Dépenses de l'agence, des véhicules et justificatifs.",
  },
  advances: {
    label: 'Avances',
    description: 'Avances accordées aux chauffeurs et remboursements.',
  },
  maintenance: {
    label: 'Maintenance',
    description: 'Pannes, diagnostics, réparations et immobilisations.',
  },
  mileage: {
    label: 'Kilométrage & entretien',
    description: 'Relevés kilométriques, vidanges et entretiens programmés.',
  },
  documents: {
    label: 'Contrats & documents',
    description: 'Documents administratifs, contrats et échéances.',
  },
  treasury: {
    label: 'Trésorerie',
    description: 'Entrées, sorties, solde et clôtures de caisse.',
  },
  reports: {
    label: 'Rapports',
    description: 'Rapports financiers et opérationnels de l’agence.',
  },
  notifications: {
    label: 'Notifications',
    description: 'Alertes de paiement, documents, pannes et entretiens.',
  },
  users: {
    label: 'Utilisateurs',
    description: 'Comptes, rôles et permissions.',
  },
  settings: {
    label: 'Paramètres',
    description: "Configuration de l'agence, devise et sauvegardes.",
  },
  account: {
    label: 'Mon compte',
    description: 'Profil, rôle et droits d’accès.',
  },
  assistant: {
    label: 'Assistant IA',
    description: 'Aide contextuelle basée sur le guide utilisateur de l’application.',
  },
  driverSpace: {
    label: 'Mon espace',
    description: 'Profil, véhicule affecté, versements, dettes et reçus.',
  },
}

export interface RoleConfig {
  label: string
  description: string
  modules: ModuleKey[]
  actions: ActionKey[]
}

const OWNER_MODULES: ModuleKey[] = [
  'dashboard',
  'drivers',
  'vehicles',
  'gps',
  'assignments',
  'payments',
  'debts',
  'expenses',
  'advances',
  'maintenance',
  'mileage',
  'documents',
  'treasury',
  'reports',
  'notifications',
  'users',
  'settings',
  'account',
  'assistant',
]

const OWNER_ACTIONS: ActionKey[] = [
  'drivers.manage',
  'vehicles.manage',
  'gps.share',
  'assignments.manage',
  'payments.record',
  'payments.cancel',
  'debts.manage',
  'expenses.manage',
  'advances.manage',
  'maintenance.manage',
  'breakdown.report',
  'mileage.manage',
  'documents.manage',
  'treasury.manage',
  'reports.view',
  'users.manage',
  'settings.manage',
  'data.reset',
]

export const roleConfig: Record<UserRole, RoleConfig> = {
  Propriétaire: {
    label: 'Propriétaire',
    description:
      "Accès complet à l'agence : chauffeurs, véhicules, finances, rapports et configuration.",
    modules: OWNER_MODULES,
    actions: OWNER_ACTIONS,
  },
  Gestionnaire: {
    label: 'Gestionnaire',
    description:
      'Gestion quotidienne : versements, dépenses autorisées, consultation et signalements.',
    modules: [
      'dashboard',
      'drivers',
      'vehicles',
      'gps',
      'assignments',
      'payments',
      'debts',
      'expenses',
      'advances',
      'maintenance',
      'mileage',
      'documents',
      'treasury',
      'reports',
      'notifications',
      'account',
      'assistant',
    ],
    actions: [
      'payments.record',
      'expenses.manage',
      'mileage.manage',
      'breakdown.report',
      'reports.view',
    ],
  },
  Chauffeur: {
    label: 'Chauffeur',
    description:
      'Espace personnel : véhicule affecté, conditions, versements, dettes et reçus.',
    modules: ['driverSpace', 'notifications', 'account', 'assistant'],
    actions: ['breakdown.report', 'gps.share'],
  },
}

export function canAccessModule(role: UserRole, module: ModuleKey): boolean {
  if (module === 'account') return true
  return roleConfig[role]?.modules.includes(module) ?? false
}

export function can(role: UserRole, action: ActionKey): boolean {
  return roleConfig[role]?.actions.includes(action) ?? false
}

export function getRoleConfig(role: UserRole): RoleConfig {
  return roleConfig[role]
}

export const roleLabels: Record<UserRole, string> = Object.fromEntries(
  (Object.keys(roleConfig) as UserRole[]).map((role) => [role, roleConfig[role].label]),
) as Record<UserRole, string>
