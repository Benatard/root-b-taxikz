import type { CompanySettings, Database } from '../types'

export const defaultCompany: CompanySettings = {
  name: 'ROOT TAXI KOLWEZI',
  legalName: 'Root-Taxikz Agence de Transport SARL',
  address: 'Avenue Kasa-Vubu, Kolwezi, Province du Lualaba',
  phone: '+243 970 000 000',
  email: 'contact@root-taxikz.cd',
  currency: 'FC',
  timezone: 'Africa/Lubumbashi',
  receiptPrefix: 'REC',
  defaultAmount: 20000,
  defaultFrequency: 'daily',
  defaultDriverDayEvery: 6,
  telegramAlertsEnabled: false,
  telegramChatId: '',
  whatsappRecipient: '',
}

export function createEmptyDatabase(): Database {
  return {
    version: 1,
    company: { ...defaultCompany },
    users: [],
    drivers: [],
    vehicles: [],
    assignments: [],
    dues: [],
    payments: [],
    expenses: [],
    advances: [],
    advanceRepayments: [],
    breakdowns: [],
    repairs: [],
    mileageLogs: [],
    maintenance: [],
    documents: [],
    treasuryEntries: [],
    cashSessions: [],
    audit: [],
    gpsPositions: [],
  }
}

export function isDatabase(value: unknown): value is Database {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<Database>
  return (
    typeof candidate.version === 'number' &&
    Array.isArray(candidate.drivers) &&
    Array.isArray(candidate.vehicles) &&
    Array.isArray(candidate.dues)
  )
}
