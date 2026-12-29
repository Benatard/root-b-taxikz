import { hashSync } from 'bcryptjs'
import { createEmptyDatabase, defaultCompany } from '../../lib/db'
import type {
  Advance,
  AdvanceRepayment,
  Assignment,
  AuditEntry,
  Breakdown,
  CashSession,
  CompanySettings,
  Database,
  Document,
  Driver,
  Due,
  Expense,
  GpsPosition,
  GpsSource,
  MaintenanceTask,
  MileageLog,
  Payment,
  Repair,
  TreasuryEntry,
  User,
  Vehicle,
} from '../../types'
import { ForgeApiError } from './client'
import { forgeRepository } from './repository'

type Row = Record<string, unknown>
type EntityRow = { id: string }

const USER_ROLES = ['Propriétaire', 'Gestionnaire', 'Chauffeur'] as const
const FREQUENCIES = ['daily', 'weekly', 'monthly', 'custom'] as const
const PAYMENT_METHODS = ['cash', 'mobile', 'transfer', 'other'] as const

function asText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value
  if (value === null || value === undefined) return fallback
  return String(value)
}

function asNumber(value: unknown, fallback = 0): number {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : fallback
}

function asBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const text = value.trim().toLowerCase()
    if (text === 'true') return true
    if (text === 'false') return false
  }
  return fallback
}

function asOptionalId(value: unknown): string | undefined {
  const text = asText(value).trim()
  return text || undefined
}

// Forge generates the physical row id used by PATCH/DELETE. The app starts with
// local UUIDs and records the local -> Forge id mapping after each create.
const forgeIds = new Map<string, string>()
const idRemap = new Map<string, string>()

export function clearIdRemap(): void {
  idRemap.clear()
}

function idKey(table: string, businessId: string): string {
  return `${table}:${businessId}`
}

function rememberRow(table: string, row: Row): void {
  const forgeId = asText(row.__forgeId).trim()
  const businessId = asText(row.id).trim()
  if (forgeId && businessId) {
    forgeIds.set(idKey(table, businessId), forgeId)
  }
}

function rememberRows(table: string, rows: Row[]): void {
  for (const row of rows) rememberRow(table, row)
}

function clearForgeIds(): void {
  forgeIds.clear()
}

function forgeIdFor(table: string, businessId: string): string | undefined {
  return forgeIds.get(idKey(table, businessId))
}

async function resolveForgeId(table: string, businessId: string): Promise<string | undefined> {
  const remapped = idRemap.get(businessId)
  if (remapped) return remapped

  const cached = forgeIdFor(table, businessId)
  if (cached) return cached

  rememberRows(table, await forgeRepository.listAll(table))
  return forgeIdFor(table, businessId)
}

function remapReferences<T>(item: T): T {
  const copy = { ...(item as Row) }
  for (const [key, value] of Object.entries(copy)) {
    if (key === 'id' || typeof value !== 'string') continue
    const mapped = idRemap.get(value)
    if (mapped) copy[key] = mapped
  }
  return copy as T
}

function remapIds<T extends { id: string }>(items: T[]): T[] {
  return items.map((item) => {
    const copy = remapReferences(item)
    copy.id = idRemap.get(item.id) ?? item.id
    return copy
  })
}

export function remapDatabaseIds(db: Database): Database {
  return {
    ...db,
    users: remapIds(db.users),
    drivers: remapIds(db.drivers),
    vehicles: remapIds(db.vehicles),
    assignments: remapIds(db.assignments),
    dues: remapIds(db.dues),
    payments: remapIds(db.payments),
    expenses: remapIds(db.expenses),
    advances: remapIds(db.advances),
    advanceRepayments: remapIds(db.advanceRepayments),
    breakdowns: remapIds(db.breakdowns),
    repairs: remapIds(db.repairs),
    mileageLogs: remapIds(db.mileageLogs),
    maintenance: remapIds(db.maintenance),
    documents: remapIds(db.documents),
    treasuryEntries: remapIds(db.treasuryEntries),
    cashSessions: remapIds(db.cashSessions),
    audit: remapIds(db.audit),
    gpsPositions: remapIds(db.gpsPositions),
  }
}

async function createRecord(table: string, businessId: string, row: Row): Promise<void> {
  const payload: Row = { ...row }
  delete payload.id
  if (table === 'company_settings') payload.business_id = businessId
  try {
    const created = await forgeRepository.create<Row>(table, payload)
    const forgeId = asText(created.__forgeId).trim()
    if (forgeId && forgeId !== businessId) idRemap.set(businessId, forgeId)
    rememberRow(table, created)
  } catch (error) {
    let existing: string | undefined
    try {
      existing = await resolveForgeId(table, businessId)
    } catch {
      throw error
    }
    if (!existing) throw error
    idRemap.set(businessId, existing)
    await forgeRepository.update(table, existing, payload)
  }
}

async function updateRecord(table: string, businessId: string, row: Row): Promise<void> {
  const forgeId = await resolveForgeId(table, businessId)
  if (!forgeId) {
    await createRecord(table, businessId, row)
    return
  }

  try {
    await forgeRepository.update(table, forgeId, row)
  } catch (error) {
    if (error instanceof ForgeApiError && error.status === 404) {
      await createRecord(table, businessId, row)
      return
    }
    throw error
  }
}

function asArray(value: unknown): Row[] {
  if (Array.isArray(value)) return value as Row[]
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value) as unknown
      if (Array.isArray(parsed)) return parsed as Row[]
    } catch {
      return []
    }
  }
  return []
}

const LEGACY_ROLES: Record<string, User['role']> = {
  admin: 'Propriétaire',
  direction: 'Propriétaire',
  proprietaire: 'Propriétaire',
  gestionnaire: 'Gestionnaire',
  chauffeur: 'Chauffeur',
}

const ROLE_TO_DB: Record<User['role'], string> = {
  Propriétaire: 'admin',
  Gestionnaire: 'gestionnaire',
  Chauffeur: 'chauffeur',
}

function asUserRole(value: unknown): User['role'] {
  const text = asText(value)
  const mapped = LEGACY_ROLES[text.trim().toLowerCase()] ?? text
  return USER_ROLES.includes(mapped as (typeof USER_ROLES)[number])
    ? (mapped as User['role'])
    : 'Gestionnaire'
}

function asFrequency(value: unknown): Assignment['frequency'] {
  const text = asText(value, 'daily')
  return FREQUENCIES.includes(text as (typeof FREQUENCIES)[number])
    ? (text as Assignment['frequency'])
    : 'daily'
}

function asPaymentMethod(value: unknown): Payment['method'] {
  const text = asText(value, 'cash')
  return PAYMENT_METHODS.includes(text as (typeof PAYMENT_METHODS)[number])
    ? (text as Payment['method'])
    : 'cash'
}

function splitName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { firstName: '', lastName: '' }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  }
}

function hashPassword(password: string): string {
  if (password.length < 4) {
    throw new Error('Le mot de passe doit contenir au moins 4 caracteres.')
  }
  return hashSync(password, 10)
}

export function normalizeUserRow(row: Row): User {
  const name =
    asText(row.name).trim() ||
    [asText(row.first_name), asText(row.last_name)].filter(Boolean).join(' ').trim()

  return {
    id: asText(row.id),
    name,
    email: asText(row.email),
    role: asUserRole(row.role),
    status: asText(row.statut) === 'inactive' ? 'inactive' : 'active',
    password: '',
    driverId: asOptionalId(row.driver_id),
  }
}

function toUserRow(user: User, passwordHash?: string): Row {
  const { firstName, lastName } = splitName(user.name)
  return {
    email: user.email,
    name: user.name,
    first_name: firstName,
    last_name: lastName,
    role: ROLE_TO_DB[user.role],
    statut: user.status,
    driver_id: user.driverId || null,
    ...(passwordHash ? { password_hash: passwordHash } : {}),
  }
}

function fromCompanyRow(row: Row): CompanySettings {
  return {
    name: asText(row.name, defaultCompany.name),
    legalName: asText(row.legal_name, defaultCompany.legalName),
    address: asText(row.address, defaultCompany.address),
    phone: asText(row.phone, defaultCompany.phone),
    email: asText(row.email, defaultCompany.email),
    currency: asText(row.currency, defaultCompany.currency),
    timezone: asText(row.timezone, defaultCompany.timezone),
    receiptPrefix: asText(row.receipt_prefix, defaultCompany.receiptPrefix),
    defaultAmount: asNumber(row.default_amount, defaultCompany.defaultAmount),
    defaultFrequency: asFrequency(row.default_frequency),
    defaultDriverDayEvery:
      row.default_driver_day_every == null
        ? defaultCompany.defaultDriverDayEvery
        : asNumber(row.default_driver_day_every),
    telegramAlertsEnabled: asBoolean(
      row.telegram_alerts_enabled,
      defaultCompany.telegramAlertsEnabled,
    ),
    telegramChatId: asText(row.telegram_chat_id, defaultCompany.telegramChatId),
    whatsappRecipient: asText(row.whatsapp_recipient, defaultCompany.whatsappRecipient),
  }
}

function toCompanyRow(company: CompanySettings): Row {
  return {
    name: company.name,
    legal_name: company.legalName,
    address: company.address,
    phone: company.phone,
    email: company.email,
    currency: company.currency,
    timezone: company.timezone,
    receipt_prefix: company.receiptPrefix,
    default_amount: company.defaultAmount,
    default_frequency: company.defaultFrequency,
    ...(companyHasDriverDay ? { default_driver_day_every: company.defaultDriverDayEvery } : {}),
    telegram_alerts_enabled: company.telegramAlertsEnabled,
    telegram_chat_id: company.telegramChatId,
    whatsapp_recipient: company.whatsappRecipient,
  }
}

function fromDriverRow(row: Row): Driver {
  return {
    id: asText(row.id),
    code: asText(row.code),
    firstName: asText(row.first_name),
    middleName: asText(row.middle_name),
    lastName: asText(row.last_name),
    gender: asText(row.gender) === 'F' ? 'F' : 'M',
    birthDate: asText(row.birth_date),
    phone: asText(row.phone),
    address: asText(row.address),
    emergencyContact: asText(row.emergency_contact),
    licenseNumber: asText(row.license_number),
    licenseCategory: asText(row.license_category),
    licenseIssuedAt: asText(row.license_issued_at),
    licenseExpiresAt: asText(row.license_expires_at),
    photo: asText(row.photo),
    hiredAt: asText(row.hired_at),
    status: asText(row.status, 'active') as Driver['status'],
    notes: asText(row.notes),
    createdAt: asText(row.created_at),
  }
}

function toDriverRow(driver: Driver): Row {
  return {
    code: driver.code,
    first_name: driver.firstName,
    middle_name: driver.middleName,
    last_name: driver.lastName,
    gender: driver.gender,
    birth_date: driver.birthDate,
    phone: driver.phone,
    address: driver.address,
    emergency_contact: driver.emergencyContact,
    license_number: driver.licenseNumber,
    license_category: driver.licenseCategory,
    license_issued_at: driver.licenseIssuedAt,
    license_expires_at: driver.licenseExpiresAt,
    photo: driver.photo,
    hired_at: driver.hiredAt,
    status: driver.status,
    notes: driver.notes,
    created_at: driver.createdAt,
  }
}

function fromVehicleRow(row: Row): Vehicle {
  return {
    id: asText(row.id),
    code: asText(row.code),
    brand: asText(row.brand),
    model: asText(row.model),
    plate: asText(row.plate),
    color: asText(row.color),
    year: asNumber(row.year),
    chassisNumber: asText(row.chassis_number),
    engineNumber: asText(row.engine_number),
    type: asText(row.type),
    seats: asNumber(row.seats),
    acquiredAt: asText(row.acquired_at),
    purchasePrice: asNumber(row.purchase_price),
    mileage: asNumber(row.mileage),
    photo: asText(row.photo),
    status: asText(row.status, 'available') as Vehicle['status'],
    notes: asText(row.notes),
    createdAt: asText(row.created_at),
  }
}

function toVehicleRow(vehicle: Vehicle): Row {
  return {
    code: vehicle.code,
    brand: vehicle.brand,
    model: vehicle.model,
    plate: vehicle.plate,
    color: vehicle.color,
    year: vehicle.year,
    chassis_number: vehicle.chassisNumber,
    engine_number: vehicle.engineNumber,
    type: vehicle.type,
    seats: vehicle.seats,
    acquired_at: vehicle.acquiredAt,
    purchase_price: vehicle.purchasePrice,
    mileage: vehicle.mileage,
    photo: vehicle.photo,
    status: vehicle.status,
    notes: vehicle.notes,
    created_at: vehicle.createdAt,
  }
}

// La colonne assignments.driver_day_every vient d'une migration : tant qu'elle
// n'existe pas dans Forge, on ne l'envoie pas (sinon Forge refuserait l'écriture).
let assignmentsHaveDriverDay = true
/** Faux tant que la colonne default_driver_day_every n'existe pas dans company_settings. */
let companyHasDriverDay = true

function fromAssignmentRow(row: Row): Assignment {
  return {
    id: asText(row.id),
    number: asText(row.number),
    driverId: asText(row.driver_id),
    vehicleId: asText(row.vehicle_id),
    startDate: asText(row.start_date),
    endDate: asText(row.end_date),
    expectedAmount: asNumber(row.expected_amount),
    frequency: asFrequency(row.frequency),
    customPeriodDays: asNumber(row.custom_period_days),
    dueTime: asText(row.due_time),
    workingDays: asText(row.working_days),
    restDays: asText(row.rest_days),
    breakdownTerms: asText(row.breakdown_terms),
    absenceTerms: asText(row.absence_terms),
    notes: asText(row.notes),
    status: asText(row.status, 'active') as Assignment['status'],
    conditionHistory: asArray(row.condition_history).map((change) => ({
      id: asText(change.id),
      effectiveFrom: asText(change.effectiveFrom),
      amount: asNumber(change.amount),
      frequency: asFrequency(change.frequency),
      note: asText(change.note),
    })),
    // Colonne absente (migration non faite) : règle désactivée.
    driverDayEvery: row.driver_day_every === undefined || row.driver_day_every === null ? 0 : asNumber(row.driver_day_every),
    createdAt: asText(row.created_at),
  }
}

function toAssignmentRow(assignment: Assignment): Row {
  return {
    number: assignment.number,
    driver_id: assignment.driverId,
    vehicle_id: assignment.vehicleId,
    start_date: assignment.startDate,
    end_date: assignment.endDate,
    expected_amount: assignment.expectedAmount,
    frequency: assignment.frequency,
    custom_period_days: assignment.customPeriodDays,
    due_time: assignment.dueTime,
    working_days: assignment.workingDays,
    rest_days: assignment.restDays,
    breakdown_terms: assignment.breakdownTerms,
    absence_terms: assignment.absenceTerms,
    notes: assignment.notes,
    status: assignment.status,
    condition_history: assignment.conditionHistory,
    ...(assignmentsHaveDriverDay ? { driver_day_every: assignment.driverDayEvery ?? 0 } : {}),
    created_at: assignment.createdAt,
  }
}

function fromDueRow(row: Row): Due {
  return {
    id: asText(row.id),
    assignmentId: asText(row.assignment_id),
    driverId: asText(row.driver_id),
    vehicleId: asText(row.vehicle_id),
    periodStart: asText(row.period_start),
    periodEnd: asText(row.period_end),
    dueDate: asText(row.due_date),
    expectedAmount: asNumber(row.expected_amount),
    paidAmount: asNumber(row.paid_amount),
    status: asText(row.status, 'pending') as Due['status'],
    note: asText(row.note),
  }
}

function toDueRow(due: Due): Row {
  return {
    assignment_id: due.assignmentId,
    driver_id: due.driverId,
    vehicle_id: due.vehicleId,
    period_start: due.periodStart,
    period_end: due.periodEnd,
    due_date: due.dueDate,
    expected_amount: due.expectedAmount,
    paid_amount: due.paidAmount,
    status: due.status,
    note: due.note,
  }
}

function fromPaymentRow(row: Row): Payment {
  return {
    id: asText(row.id),
    receiptNumber: asText(row.receipt_number),
    assignmentId: asText(row.assignment_id),
    dueId: asText(row.due_id),
    driverId: asText(row.driver_id),
    vehicleId: asText(row.vehicle_id),
    date: asText(row.date),
    periodLabel: asText(row.period_label),
    expectedAmount: asNumber(row.expected_amount),
    amount: asNumber(row.amount),
    remainingAfter: asNumber(row.remaining_after),
    method: asPaymentMethod(row.method),
    receivedBy: asText(row.received_by),
    reference: asText(row.reference),
    note: asText(row.note),
  }
}

function toPaymentRow(payment: Payment): Row {
  return {
    receipt_number: payment.receiptNumber,
    assignment_id: payment.assignmentId || null,
    due_id: payment.dueId || null,
    driver_id: payment.driverId || null,
    vehicle_id: payment.vehicleId || null,
    date: payment.date,
    period_label: payment.periodLabel,
    expected_amount: payment.expectedAmount,
    amount: payment.amount,
    remaining_after: payment.remainingAfter,
    method: payment.method,
    received_by: payment.receivedBy || null,
    reference: payment.reference,
    note: payment.note,
  }
}

function fromExpenseRow(row: Row): Expense {
  return {
    id: asText(row.id),
    reference: asText(row.reference),
    date: asText(row.date),
    category: asText(row.category, 'other') as Expense['category'],
    amount: asNumber(row.amount),
    vehicleId: asText(row.vehicle_id),
    driverId: asText(row.driver_id),
    description: asText(row.description),
    paidBy: asText(row.paid_by),
    method: asPaymentMethod(row.method),
    receiptUrl: asText(row.receipt_url),
    notes: asText(row.notes),
    userId: asText(row.user_id),
  }
}

function toExpenseRow(expense: Expense): Row {
  return {
    reference: expense.reference,
    date: expense.date,
    category: expense.category,
    amount: expense.amount,
    vehicle_id: expense.vehicleId || null,
    driver_id: expense.driverId || null,
    description: expense.description,
    paid_by: expense.paidBy,
    method: expense.method,
    receipt_url: expense.receiptUrl,
    notes: expense.notes,
    user_id: expense.userId || null,
  }
}

function fromAdvanceRow(row: Row): Advance {
  return {
    id: asText(row.id),
    reference: asText(row.reference),
    driverId: asText(row.driver_id),
    date: asText(row.date),
    amount: asNumber(row.amount),
    reason: asText(row.reason),
    repaymentMode: asText(row.repayment_mode),
    installments: asNumber(row.installments),
    repaidAmount: asNumber(row.repaid_amount),
    status: asText(row.status) === 'closed' ? 'closed' : 'open',
    note: asText(row.note),
    userId: asText(row.user_id),
  }
}

function toAdvanceRow(advance: Advance): Row {
  return {
    reference: advance.reference,
    driver_id: advance.driverId || null,
    date: advance.date,
    amount: advance.amount,
    reason: advance.reason,
    repayment_mode: advance.repaymentMode,
    installments: advance.installments,
    repaid_amount: advance.repaidAmount,
    status: advance.status,
    note: advance.note,
    user_id: advance.userId || null,
  }
}

function fromRepaymentRow(row: Row): AdvanceRepayment {
  return {
    id: asText(row.id),
    advanceId: asText(row.advance_id),
    driverId: asText(row.driver_id),
    date: asText(row.date),
    amount: asNumber(row.amount),
    method: asPaymentMethod(row.method),
    note: asText(row.note),
    userId: asText(row.user_id),
  }
}

function toRepaymentRow(repayment: AdvanceRepayment): Row {
  return {
    advance_id: repayment.advanceId,
    driver_id: repayment.driverId || null,
    date: repayment.date,
    amount: repayment.amount,
    method: repayment.method,
    note: repayment.note,
    user_id: repayment.userId || null,
  }
}

function fromBreakdownRow(row: Row): Breakdown {
  return {
    id: asText(row.id),
    vehicleId: asText(row.vehicle_id),
    driverId: asText(row.driver_id),
    reportedAt: asText(row.reported_at),
    description: asText(row.description),
    severity: asText(row.severity, 'medium') as Breakdown['severity'],
    photo: asText(row.photo),
    mileage: asNumber(row.mileage),
    status: asText(row.status, 'open') as Breakdown['status'],
    userId: asText(row.user_id),
  }
}

function toBreakdownRow(breakdown: Breakdown): Row {
  return {
    vehicle_id: breakdown.vehicleId || null,
    driver_id: breakdown.driverId || null,
    reported_at: breakdown.reportedAt,
    description: breakdown.description,
    severity: breakdown.severity,
    photo: breakdown.photo,
    mileage: breakdown.mileage,
    status: breakdown.status,
    user_id: breakdown.userId || null,
  }
}

function fromRepairRow(row: Row): Repair {
  return {
    id: asText(row.id),
    breakdownId: asText(row.breakdown_id),
    vehicleId: asText(row.vehicle_id),
    garage: asText(row.garage),
    diagnosis: asText(row.diagnosis),
    estimatedCost: asNumber(row.estimated_cost),
    actualCost: asNumber(row.actual_cost),
    startDate: asText(row.start_date),
    endDate: asText(row.end_date),
    parts: asText(row.parts),
    notes: asText(row.notes),
    status: asText(row.status, 'planned') as Repair['status'],
    userId: asText(row.user_id),
  }
}

function toRepairRow(repair: Repair): Row {
  return {
    breakdown_id: repair.breakdownId || null,
    vehicle_id: repair.vehicleId || null,
    garage: repair.garage,
    diagnosis: repair.diagnosis,
    estimated_cost: repair.estimatedCost,
    actual_cost: repair.actualCost,
    start_date: repair.startDate,
    end_date: repair.endDate,
    parts: repair.parts,
    notes: repair.notes,
    status: repair.status,
    user_id: repair.userId || null,
  }
}

function fromMileageRow(row: Row): MileageLog {
  return {
    id: asText(row.id),
    vehicleId: asText(row.vehicle_id),
    driverId: asText(row.driver_id),
    date: asText(row.date),
    mileage: asNumber(row.mileage),
    note: asText(row.note),
    userId: asText(row.user_id),
  }
}

function toMileageRow(log: MileageLog): Row {
  return {
    vehicle_id: log.vehicleId || null,
    driver_id: log.driverId || null,
    date: log.date,
    mileage: log.mileage,
    note: log.note,
    user_id: log.userId || null,
  }
}

function fromMaintenanceRow(row: Row): MaintenanceTask {
  return {
    id: asText(row.id),
    vehicleId: asText(row.vehicle_id),
    type: asText(row.type, 'other') as MaintenanceTask['type'],
    title: asText(row.title),
    dueMileage: asNumber(row.due_mileage),
    dueDate: asText(row.due_date),
    doneAt: asText(row.done_at),
    status: asText(row.status, 'planned') as MaintenanceTask['status'],
    notes: asText(row.notes),
    userId: asText(row.user_id),
  }
}

function toMaintenanceRow(task: MaintenanceTask): Row {
  return {
    vehicle_id: task.vehicleId || null,
    type: task.type,
    title: task.title,
    due_mileage: task.dueMileage,
    due_date: task.dueDate,
    done_at: task.doneAt,
    status: task.status,
    notes: task.notes,
    user_id: task.userId || null,
  }
}

function fromDocumentRow(row: Row): Document {
  return {
    id: asText(row.id),
    type: asText(row.type, 'other') as Document['type'],
    title: asText(row.title),
    reference: asText(row.reference),
    driverId: asText(row.driver_id),
    vehicleId: asText(row.vehicle_id),
    issuedAt: asText(row.issued_at),
    expiresAt: asText(row.expires_at),
    fileUrl: asText(row.file_url),
    notes: asText(row.notes),
    createdAt: asText(row.created_at),
  }
}

function toDocumentRow(document: Document): Row {
  return {
    type: document.type,
    title: document.title,
    reference: document.reference,
    driver_id: document.driverId || null,
    vehicle_id: document.vehicleId || null,
    issued_at: document.issuedAt,
    expires_at: document.expiresAt,
    file_url: document.fileUrl,
    notes: document.notes,
    created_at: document.createdAt,
  }
}

function fromTreasuryRow(row: Row): TreasuryEntry {
  return {
    id: asText(row.id),
    date: asText(row.date),
    type: asText(row.type) === 'out' ? 'out' : 'in',
    category: asText(row.category),
    amount: asNumber(row.amount),
    method: asPaymentMethod(row.method),
    reference: asText(row.reference),
    description: asText(row.description),
    userId: asText(row.user_id),
  }
}

function toTreasuryRow(entry: TreasuryEntry): Row {
  return {
    date: entry.date,
    type: entry.type,
    category: entry.category,
    amount: entry.amount,
    method: entry.method,
    reference: entry.reference,
    description: entry.description,
    user_id: entry.userId || null,
  }
}

function fromCashSessionRow(row: Row): CashSession {
  return {
    id: asText(row.id),
    date: asText(row.date),
    openingAmount: asNumber(row.opening_amount),
    closingAmount: asNumber(row.closing_amount),
    theoreticalAmount: asNumber(row.theoretical_amount),
    realAmount: asNumber(row.real_amount),
    difference: asNumber(row.difference),
    note: asText(row.note),
    status: asText(row.status) === 'open' ? 'open' : 'closed',
    userId: asText(row.user_id),
  }
}

function toCashSessionRow(session: CashSession): Row {
  return {
    date: session.date,
    opening_amount: session.openingAmount,
    closing_amount: session.closingAmount,
    theoretical_amount: session.theoreticalAmount,
    real_amount: session.realAmount,
    difference: session.difference,
    note: session.note,
    status: session.status,
    user_id: session.userId || null,
  }
}

function fromAuditRow(row: Row): AuditEntry {
  return {
    id: asText(row.id),
    date: asText(row.date),
    userId: asText(row.user_id),
    action: asText(row.action),
    entity: asText(row.entity),
    entityId: asText(row.entity_id),
    oldValue: asText(row.old_value),
    newValue: asText(row.new_value),
    reason: asText(row.reason),
  }
}

function toAuditRow(entry: AuditEntry): Row {
  return {
    date: entry.date,
    user_id: entry.userId || null,
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId,
    old_value: entry.oldValue,
    new_value: entry.newValue,
    reason: entry.reason,
  }
}

function asGpsSource(value: unknown): GpsSource {
  return asText(value) === 'device' ? 'device' : 'smartphone'
}

function fromGpsPositionRow(row: Row): GpsPosition {
  return {
    id: asText(row.id),
    vehicleId: asText(row.vehicle_id),
    driverId: asText(row.driver_id),
    latitude: asNumber(row.latitude),
    longitude: asNumber(row.longitude),
    accuracy: asNumber(row.accuracy),
    speed: asNumber(row.speed),
    heading: asNumber(row.heading),
    recordedAt: asText(row.recorded_at),
    source: asGpsSource(row.source),
  }
}

function toGpsPositionRow(position: GpsPosition): Row {
  return {
    vehicle_id: position.vehicleId,
    driver_id: position.driverId || null,
    latitude: position.latitude,
    longitude: position.longitude,
    accuracy: position.accuracy,
    speed: position.speed,
    heading: position.heading,
    recorded_at: position.recordedAt,
    source: position.source,
  }
}

export async function updateUserPassword(userId: string, password: string): Promise<void> {
  const forgeId = await resolveForgeId('users', userId)
  if (!forgeId) throw new Error('Utilisateur introuvable dans Forge Console.')
  await forgeRepository.update('users', forgeId, { password_hash: hashPassword(password) })
}

export async function loadRemoteDatabase(): Promise<Database> {
  const [
    companyRows,
    userRows,
    driverRows,
    vehicleRows,
    assignmentRows,
    dueRows,
    paymentRows,
    expenseRows,
    advanceRows,
    repaymentRows,
    breakdownRows,
    repairRows,
    mileageRows,
    maintenanceRows,
    documentRows,
    treasuryRows,
    cashRows,
    auditRows,
    gpsRows,
  ] = await Promise.all([
    forgeRepository.listAll('company_settings'),
    forgeRepository.listAll('users'),
    forgeRepository.listAll('drivers'),
    forgeRepository.listAll('vehicles'),
    forgeRepository.listAll('assignments'),
    forgeRepository.listAll('dues'),
    forgeRepository.listAll('payments'),
    forgeRepository.listAll('expenses'),
    forgeRepository.listAll('advances'),
    forgeRepository.listAll('advance_repayments'),
    forgeRepository.listAll('breakdowns'),
    forgeRepository.listAll('repairs'),
    forgeRepository.listAll('mileage_logs'),
    forgeRepository.listAll('maintenance_tasks'),
    forgeRepository.listAll('documents'),
    forgeRepository.listAll('treasury_entries'),
    forgeRepository.listAll('cash_sessions'),
    forgeRepository.listAll('audit_entries'),
    forgeRepository.listAll('gps_positions'),
  ])

  clearForgeIds()
  rememberRows('company_settings', companyRows)
  companyHasDriverDay =
    companyRows.length === 0 || companyRows.some((row) => 'default_driver_day_every' in row)
  rememberRows('users', userRows)
  rememberRows('drivers', driverRows)
  rememberRows('vehicles', vehicleRows)
  rememberRows('assignments', assignmentRows)
  // Base vide : on suppose le schéma à jour. Sinon, la colonne doit être présente.
  assignmentsHaveDriverDay =
    assignmentRows.length === 0 || assignmentRows.some((row) => 'driver_day_every' in row)
  rememberRows('dues', dueRows)
  rememberRows('payments', paymentRows)
  rememberRows('expenses', expenseRows)
  rememberRows('advances', advanceRows)
  rememberRows('advance_repayments', repaymentRows)
  rememberRows('breakdowns', breakdownRows)
  rememberRows('repairs', repairRows)
  rememberRows('mileage_logs', mileageRows)
  rememberRows('maintenance_tasks', maintenanceRows)
  rememberRows('documents', documentRows)
  rememberRows('treasury_entries', treasuryRows)
  rememberRows('cash_sessions', cashRows)
  rememberRows('audit_entries', auditRows)
  rememberRows('gps_positions', gpsRows)

  return {
    version: 1,
    company: companyRows.length > 0 ? fromCompanyRow(companyRows[0]) : { ...defaultCompany },
    users: userRows.map(normalizeUserRow),
    drivers: driverRows.map(fromDriverRow),
    vehicles: vehicleRows.map(fromVehicleRow),
    assignments: assignmentRows.map(fromAssignmentRow),
    dues: dueRows.map(fromDueRow),
    payments: paymentRows.map(fromPaymentRow),
    expenses: expenseRows.map(fromExpenseRow),
    advances: advanceRows.map(fromAdvanceRow),
    advanceRepayments: repaymentRows.map(fromRepaymentRow),
    breakdowns: breakdownRows.map(fromBreakdownRow),
    repairs: repairRows.map(fromRepairRow),
    mileageLogs: mileageRows.map(fromMileageRow),
    maintenance: maintenanceRows.map(fromMaintenanceRow),
    documents: documentRows.map(fromDocumentRow),
    treasuryEntries: treasuryRows.map(fromTreasuryRow),
    cashSessions: cashRows.map(fromCashSessionRow),
    audit: auditRows.map(fromAuditRow),
    gpsPositions: gpsRows.map(fromGpsPositionRow),
  }
}

async function removeMissing<T extends EntityRow>(
  table: string,
  previous: T[],
  next: T[],
): Promise<void> {
  const nextIds = new Set(next.map((item) => item.id))
  for (const item of previous) {
    if (nextIds.has(item.id)) continue
    const forgeId = await resolveForgeId(table, item.id)
    if (forgeId) await forgeRepository.remove(table, forgeId)
  }
}

async function upsertTable<T extends EntityRow>(
  table: string,
  previous: T[],
  next: T[],
  toRow: (item: T) => Row,
): Promise<void> {
  const previousById = new Map(previous.map((item) => [item.id, item]))

  for (const item of next) {
    const before = previousById.get(item.id)
    if (!before) {
      await createRecord(table, item.id, toRow(remapReferences(item)))
      continue
    }

    if (JSON.stringify(before) !== JSON.stringify(item)) {
      await updateRecord(table, item.id, toRow(remapReferences(item)))
    }
  }
}

async function syncUsers(previous: User[], next: User[]): Promise<void> {
  await removeMissing('users', previous, next)

  const previousById = new Map(previous.map((user) => [user.id, user]))

  for (const user of next) {
    const before = previousById.get(user.id)
    if (!before) {
      await createRecord(
        'users',
        user.id,
        toUserRow(remapReferences(user), hashPassword(user.password)),
      )
      continue
    }

    if (JSON.stringify(before) === JSON.stringify(user)) continue
    const passwordChanged = Boolean(user.password) && user.password !== before.password
    await updateRecord(
      'users',
      user.id,
      toUserRow(
        remapReferences(user),
        passwordChanged ? hashPassword(user.password) : undefined,
      ),
    )
  }
}

export async function syncDatabase(previous: Database, next: Database): Promise<Database> {
  const working = remapDatabaseIds(next)

  if (JSON.stringify(previous.company) !== JSON.stringify(working.company)) {
    await updateRecord('company_settings', 'main', toCompanyRow(working.company))
  }

  await removeMissing('gps_positions', previous.gpsPositions, working.gpsPositions)
  await removeMissing('audit_entries', previous.audit, working.audit)
  await removeMissing('cash_sessions', previous.cashSessions, working.cashSessions)
  await removeMissing('treasury_entries', previous.treasuryEntries, working.treasuryEntries)
  await removeMissing('documents', previous.documents, working.documents)
  await removeMissing('maintenance_tasks', previous.maintenance, working.maintenance)
  await removeMissing('mileage_logs', previous.mileageLogs, working.mileageLogs)
  await removeMissing('repairs', previous.repairs, working.repairs)
  await removeMissing('breakdowns', previous.breakdowns, working.breakdowns)
  await removeMissing('advance_repayments', previous.advanceRepayments, working.advanceRepayments)
  await removeMissing('advances', previous.advances, working.advances)
  await removeMissing('expenses', previous.expenses, working.expenses)
  await removeMissing('payments', previous.payments, working.payments)
  await removeMissing('dues', previous.dues, working.dues)
  await removeMissing('assignments', previous.assignments, working.assignments)
  await removeMissing('vehicles', previous.vehicles, working.vehicles)
  await removeMissing('drivers', previous.drivers, working.drivers)

  await upsertTable('drivers', previous.drivers, working.drivers, toDriverRow)
  await upsertTable('vehicles', previous.vehicles, working.vehicles, toVehicleRow)
  await syncUsers(previous.users, working.users)
  await upsertTable('gps_positions', previous.gpsPositions, working.gpsPositions, toGpsPositionRow)
  await upsertTable('assignments', previous.assignments, working.assignments, toAssignmentRow)
  await upsertTable('dues', previous.dues, working.dues, toDueRow)
  await upsertTable('payments', previous.payments, working.payments, toPaymentRow)
  await upsertTable('expenses', previous.expenses, working.expenses, toExpenseRow)
  await upsertTable('advances', previous.advances, working.advances, toAdvanceRow)
  await upsertTable(
    'advance_repayments',
    previous.advanceRepayments,
    working.advanceRepayments,
    toRepaymentRow,
  )
  await upsertTable('breakdowns', previous.breakdowns, working.breakdowns, toBreakdownRow)
  await upsertTable('repairs', previous.repairs, working.repairs, toRepairRow)
  await upsertTable('mileage_logs', previous.mileageLogs, working.mileageLogs, toMileageRow)
  await upsertTable('maintenance_tasks', previous.maintenance, working.maintenance, toMaintenanceRow)
  await upsertTable('documents', previous.documents, working.documents, toDocumentRow)
  await upsertTable('treasury_entries', previous.treasuryEntries, working.treasuryEntries, toTreasuryRow)
  await upsertTable('cash_sessions', previous.cashSessions, working.cashSessions, toCashSessionRow)
  await upsertTable('audit_entries', previous.audit, working.audit, toAuditRow)

  return remapDatabaseIds(working)
}

export { createEmptyDatabase, forgeRepository }
