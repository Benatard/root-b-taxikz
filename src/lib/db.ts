import seedData from '../data/db.json'
import type { Database } from '../types'

const STORAGE_KEY = 'root-taxikz-db'

export const seedDatabase = seedData as Database

export function cloneSeed(): Database {
  return JSON.parse(JSON.stringify(seedData)) as Database
}

export function loadDatabase(): Database {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return cloneSeed()
    const parsed = JSON.parse(raw) as Partial<Database>
    if (!parsed || parsed.version !== seedDatabase.version) return cloneSeed()

    const base = cloneSeed()
    return {
      ...base,
      ...parsed,
      company: { ...base.company, ...(parsed.company ?? {}) },
      users: parsed.users ?? base.users,
      drivers: parsed.drivers ?? base.drivers,
      vehicles: parsed.vehicles ?? base.vehicles,
      assignments: parsed.assignments ?? base.assignments,
      dues: parsed.dues ?? base.dues,
      payments: parsed.payments ?? base.payments,
      expenses: parsed.expenses ?? base.expenses,
      advances: parsed.advances ?? base.advances,
      advanceRepayments: parsed.advanceRepayments ?? base.advanceRepayments,
      breakdowns: parsed.breakdowns ?? base.breakdowns,
      repairs: parsed.repairs ?? base.repairs,
      mileageLogs: parsed.mileageLogs ?? base.mileageLogs,
      maintenance: parsed.maintenance ?? base.maintenance,
      documents: parsed.documents ?? base.documents,
      treasuryEntries: parsed.treasuryEntries ?? base.treasuryEntries,
      cashSessions: parsed.cashSessions ?? base.cashSessions,
      audit: parsed.audit ?? base.audit,
    }
  } catch {
    return cloneSeed()
  }
}

export function persistDatabase(database: Database): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(database))
  } catch {
    // Storage may be unavailable in private mode; the app keeps working in memory.
  }
}

export function clearPersistedDatabase(): void {
  window.localStorage.removeItem(STORAGE_KEY)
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
