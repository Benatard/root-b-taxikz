export type ID = string

export type UserRole = 'Propriétaire' | 'Gestionnaire' | 'Chauffeur'

export type DriverStatus = 'active' | 'suspended' | 'leave' | 'inactive'

export type VehicleStatus = 'available' | 'in_service' | 'maintenance' | 'immobilized' | 'sold'

export type PaymentFrequency = 'daily' | 'weekly' | 'monthly' | 'custom'

export type AssignmentStatus = 'active' | 'ended' | 'cancelled'

export type DueStatus = 'pending' | 'partial' | 'paid' | 'overdue' | 'waived'

export type PaymentMethod = 'cash' | 'mobile' | 'transfer' | 'other'

export type ExpenseCategory =
  | 'fuel'
  | 'repair'
  | 'maintenance'
  | 'parts'
  | 'wash'
  | 'parking'
  | 'admin'
  | 'insurance'
  | 'taxes'
  | 'salary'
  | 'other'

export type BreakdownSeverity = 'low' | 'medium' | 'high' | 'critical'

export type BreakdownStatus = 'open' | 'diagnosed' | 'repairing' | 'repaired' | 'closed'

export type RepairStatus = 'planned' | 'in_progress' | 'done'

export type MaintenanceType = 'oil' | 'tires' | 'technical' | 'service' | 'other'

export type MaintenanceStatus = 'planned' | 'done' | 'overdue'

export type DocumentType =
  | 'license'
  | 'registration'
  | 'insurance'
  | 'technical'
  | 'transport_auth'
  | 'contract'
  | 'receipt'
  | 'invoice'
  | 'other'

export type TreasuryType = 'in' | 'out'

export interface CompanySettings {
  name: string
  legalName: string
  address: string
  phone: string
  email: string
  currency: string
  timezone: string
  receiptPrefix: string
  defaultAmount: number
  defaultFrequency: PaymentFrequency
  /** Jour chauffeur proposé aux nouvelles affectations journalières : 1 jour sur N (0 = aucun). */
  defaultDriverDayEvery: number
  telegramAlertsEnabled: boolean
  telegramChatId: string
  whatsappRecipient: string
}

export interface User {
  id: ID
  name: string
  email: string
  role: UserRole
  status: 'active' | 'inactive'
  password: string
  driverId?: ID
}

export interface Driver {
  id: ID
  code: string
  firstName: string
  middleName: string
  lastName: string
  gender: 'M' | 'F'
  birthDate: string
  phone: string
  address: string
  emergencyContact: string
  licenseNumber: string
  licenseCategory: string
  licenseIssuedAt: string
  licenseExpiresAt: string
  photo: string
  hiredAt: string
  status: DriverStatus
  notes: string
  createdAt: string
}

export interface Vehicle {
  id: ID
  code: string
  brand: string
  model: string
  plate: string
  color: string
  year: number
  chassisNumber: string
  engineNumber: string
  type: string
  seats: number
  acquiredAt: string
  purchasePrice: number
  mileage: number
  photo: string
  status: VehicleStatus
  notes: string
  createdAt: string
}

export interface ConditionChange {
  id: ID
  effectiveFrom: string
  amount: number
  frequency: PaymentFrequency
  note: string
}

export interface Assignment {
  id: ID
  number: string
  driverId: ID
  vehicleId: ID
  startDate: string
  endDate: string
  expectedAmount: number
  frequency: PaymentFrequency
  customPeriodDays: number
  dueTime: string
  workingDays: string
  restDays: string
  breakdownTerms: string
  absenceTerms: string
  notes: string
  status: AssignmentStatus
  conditionHistory: ConditionChange[]
  /**
   * Jour du chauffeur : 1 jour sur N (compté depuis le début du contrat) lui
   * appartient, sans échéance ce jour-là. 0 = aucun. Affectations journalières.
   */
  driverDayEvery: number
  createdAt: string
}

export interface Due {
  id: ID
  assignmentId: ID
  driverId: ID
  vehicleId: ID
  periodStart: string
  periodEnd: string
  dueDate: string
  expectedAmount: number
  paidAmount: number
  status: DueStatus
  note: string
}

export interface Payment {
  id: ID
  receiptNumber: string
  assignmentId: ID
  dueId: ID
  driverId: ID
  vehicleId: ID
  date: string
  periodLabel: string
  expectedAmount: number
  amount: number
  remainingAfter: number
  method: PaymentMethod
  receivedBy: ID
  reference: string
  note: string
}

export interface Expense {
  id: ID
  reference: string
  date: string
  category: ExpenseCategory
  amount: number
  vehicleId: ID
  driverId: ID
  description: string
  paidBy: string
  method: PaymentMethod
  receiptUrl: string
  notes: string
  userId: ID
}

export interface Advance {
  id: ID
  reference: string
  driverId: ID
  date: string
  amount: number
  reason: string
  repaymentMode: string
  installments: number
  repaidAmount: number
  status: 'open' | 'closed'
  note: string
  userId: ID
}

export interface AdvanceRepayment {
  id: ID
  advanceId: ID
  driverId: ID
  date: string
  amount: number
  method: PaymentMethod
  note: string
  userId: ID
}

export interface Breakdown {
  id: ID
  vehicleId: ID
  driverId: ID
  reportedAt: string
  description: string
  severity: BreakdownSeverity
  photo: string
  mileage: number
  status: BreakdownStatus
  userId: ID
}

export interface Repair {
  id: ID
  breakdownId: ID
  vehicleId: ID
  garage: string
  diagnosis: string
  estimatedCost: number
  actualCost: number
  startDate: string
  endDate: string
  parts: string
  notes: string
  status: RepairStatus
  userId: ID
}

export interface MileageLog {
  id: ID
  vehicleId: ID
  driverId: ID
  date: string
  mileage: number
  note: string
  userId: ID
}

export interface MaintenanceTask {
  id: ID
  vehicleId: ID
  type: MaintenanceType
  title: string
  dueMileage: number
  dueDate: string
  doneAt: string
  status: MaintenanceStatus
  notes: string
  userId: ID
}

export interface Document {
  id: ID
  type: DocumentType
  title: string
  reference: string
  driverId: ID
  vehicleId: ID
  issuedAt: string
  expiresAt: string
  fileUrl: string
  notes: string
  createdAt: string
}

export interface TreasuryEntry {
  id: ID
  date: string
  type: TreasuryType
  category: string
  amount: number
  method: PaymentMethod
  reference: string
  description: string
  userId: ID
}

export interface CashSession {
  id: ID
  date: string
  openingAmount: number
  closingAmount: number
  theoreticalAmount: number
  realAmount: number
  difference: number
  note: string
  status: 'open' | 'closed'
  userId: ID
}

export interface AuditEntry {
  id: ID
  date: string
  userId: ID
  action: string
  entity: string
  entityId: string
  oldValue: string
  newValue: string
  reason: string
}

export type GpsSource = 'smartphone' | 'device'

export interface GpsPosition {
  id: ID
  vehicleId: ID
  driverId: ID
  latitude: number
  longitude: number
  accuracy: number
  speed: number
  heading: number
  recordedAt: string
  source: GpsSource
}

export interface Database {
  version: number
  company: CompanySettings
  users: User[]
  drivers: Driver[]
  vehicles: Vehicle[]
  assignments: Assignment[]
  dues: Due[]
  payments: Payment[]
  expenses: Expense[]
  advances: Advance[]
  advanceRepayments: AdvanceRepayment[]
  breakdowns: Breakdown[]
  repairs: Repair[]
  mileageLogs: MileageLog[]
  maintenance: MaintenanceTask[]
  documents: Document[]
  treasuryEntries: TreasuryEntry[]
  cashSessions: CashSession[]
  audit: AuditEntry[]
  gpsPositions: GpsPosition[]
}
