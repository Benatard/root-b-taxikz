import type { IconType } from 'react-icons'
import {
  FiActivity,
  FiAlertTriangle,
  FiBarChart2,
  FiBell,
  FiBriefcase,
  FiCreditCard,
  FiCpu,
  FiDollarSign,
  FiFileText,
  FiGrid,
  FiLink,
  FiMapPin,
  FiSettings,
  FiShoppingBag,
  FiTool,
  FiTruck,
  FiUser,
  FiUserCheck,
  FiUsers,
  FiZap,
} from 'react-icons/fi'
import type { UserRole } from '../types'
import { canAccessModule } from '../lib/permissions'
import type { ModuleKey } from '../lib/permissions'

export interface NavItem {
  to: string
  label: string
  icon: IconType
  module: ModuleKey
  end?: boolean
}

export interface NavSection {
  label: string
  items: NavItem[]
}

export const navSections: NavSection[] = [
  {
    label: 'Mon espace',
    items: [
      { to: '/app/mon-espace', label: 'Espace chauffeur', icon: FiUser, module: 'driverSpace' },
    ],
  },
  {
    label: 'Pilotage',
    items: [
      { to: '/app', label: 'Tableau de bord', icon: FiGrid, module: 'dashboard', end: true },
      { to: '/app/rapports', label: 'Rapports', icon: FiBarChart2, module: 'reports' },
      { to: '/app/notifications', label: 'Notifications', icon: FiBell, module: 'notifications' },
      { to: '/app/assistant', label: 'Assistant IA', icon: FiCpu, module: 'assistant' },
    ],
  },
  {
    label: 'Exploitation',
    items: [
      { to: '/app/chauffeurs', label: 'Chauffeurs', icon: FiUsers, module: 'drivers' },
      { to: '/app/vehicules', label: 'Véhicules', icon: FiTruck, module: 'vehicles' },
      { to: '/app/gps', label: 'Suivi GPS', icon: FiMapPin, module: 'gps' },
      { to: '/app/affectations', label: 'Affectations', icon: FiLink, module: 'assignments' },
      { to: '/app/maintenance', label: 'Maintenance', icon: FiTool, module: 'maintenance' },
      { to: '/app/kilometrage', label: 'Kilométrage', icon: FiActivity, module: 'mileage' },
      { to: '/app/documents', label: 'Documents', icon: FiFileText, module: 'documents' },
    ],
  },
  {
    label: 'Finances',
    items: [
      { to: '/app/versements-du-jour', label: 'Versements du jour', icon: FiZap, module: 'payments' },
      { to: '/app/versements', label: 'Versements', icon: FiCreditCard, module: 'payments' },
      { to: '/app/dettes', label: 'Dettes & impayés', icon: FiAlertTriangle, module: 'debts' },
      { to: '/app/depenses', label: 'Dépenses', icon: FiShoppingBag, module: 'expenses' },
      { to: '/app/avances', label: 'Avances', icon: FiDollarSign, module: 'advances' },
      { to: '/app/tresorerie', label: 'Trésorerie', icon: FiBriefcase, module: 'treasury' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/app/utilisateurs', label: 'Utilisateurs', icon: FiUserCheck, module: 'users' },
      { to: '/app/parametres', label: 'Paramètres', icon: FiSettings, module: 'settings' },
    ],
  },
]

export const allNavItems = navSections.flatMap((section) => section.items)

export function getNavSectionsForRole(role: UserRole): NavSection[] {
  return navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => canAccessModule(role, item.module)),
    }))
    .filter((section) => section.items.length > 0)
}

export function getNavItemsForRole(role: UserRole): NavItem[] {
  return getNavSectionsForRole(role).flatMap((section) => section.items)
}
