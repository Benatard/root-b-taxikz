import type { ReactNode } from 'react'
import type {
  BreakdownSeverity,
  BreakdownStatus,
  Document,
  DriverStatus,
  DueStatus,
  MaintenanceStatus,
  PaymentMethod,
  RepairStatus,
  VehicleStatus,
} from '../../types'
import {
  breakdownStatusLabels,
  documentTypeLabels,
  driverStatusLabels,
  dueStatusLabels,
  maintenanceStatusLabels,
  methodLabels,
  repairStatusLabels,
  severityLabels,
  vehicleStatusLabels,
} from '../../lib/domain'

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'

const tones: Record<Tone, string> = {
  primary: 'border-primary/25 bg-primary/[0.08] text-primary dark:text-primary-light',
  success: 'border-success/25 bg-success/[0.08] text-success',
  warning: 'border-warning/25 bg-warning/[0.08] text-warning',
  danger: 'border-danger/25 bg-danger/[0.08] text-danger',
  info: 'border-info/25 bg-info/[0.08] text-info',
  neutral: 'border-stroke bg-gray2 text-body dark:border-[#353E4D] dark:bg-white/[0.04] dark:text-body-dark',
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return <span className={`badge-root ${tones[tone]}`}>{children}</span>
}

const driverTones: Record<DriverStatus, Tone> = {
  active: 'success',
  suspended: 'danger',
  leave: 'warning',
  inactive: 'neutral',
}

export function DriverBadge({ status }: { status: DriverStatus }) {
  return <Badge tone={driverTones[status]}>{driverStatusLabels[status]}</Badge>
}

const vehicleTones: Record<VehicleStatus, Tone> = {
  available: 'success',
  in_service: 'primary',
  maintenance: 'warning',
  immobilized: 'danger',
  sold: 'neutral',
}

export function VehicleBadge({ status }: { status: VehicleStatus }) {
  return <Badge tone={vehicleTones[status]}>{vehicleStatusLabels[status]}</Badge>
}

const dueTones: Record<DueStatus, Tone> = {
  pending: 'neutral',
  partial: 'warning',
  paid: 'success',
  overdue: 'danger',
  waived: 'info',
}

export function DueBadge({ status }: { status: DueStatus }) {
  return <Badge tone={dueTones[status]}>{dueStatusLabels[status]}</Badge>
}

export function MethodBadge({ method }: { method: PaymentMethod }) {
  return <Badge tone="info">{methodLabels[method]}</Badge>
}

const severityTones: Record<BreakdownSeverity, Tone> = {
  low: 'info',
  medium: 'warning',
  high: 'danger',
  critical: 'danger',
}

export function SeverityBadge({ severity }: { severity: BreakdownSeverity }) {
  return <Badge tone={severityTones[severity]}>{severityLabels[severity]}</Badge>
}

const breakdownTones: Record<BreakdownStatus, Tone> = {
  open: 'danger',
  diagnosed: 'warning',
  repairing: 'warning',
  repaired: 'success',
  closed: 'neutral',
}

export function BreakdownBadge({ status }: { status: BreakdownStatus }) {
  return <Badge tone={breakdownTones[status]}>{breakdownStatusLabels[status]}</Badge>
}

const repairTones: Record<RepairStatus, Tone> = {
  planned: 'info',
  in_progress: 'warning',
  done: 'success',
}

export function RepairBadge({ status }: { status: RepairStatus }) {
  return <Badge tone={repairTones[status]}>{repairStatusLabels[status]}</Badge>
}

const maintenanceTones: Record<MaintenanceStatus, Tone> = {
  planned: 'info',
  done: 'success',
  overdue: 'danger',
}

export function MaintenanceBadge({ status }: { status: MaintenanceStatus }) {
  return <Badge tone={maintenanceTones[status]}>{maintenanceStatusLabels[status]}</Badge>
}

const documentTones: Record<'expired' | 'soon' | 'valid', Tone> = {
  expired: 'danger',
  soon: 'warning',
  valid: 'success',
}

const documentStatusLabels: Record<'expired' | 'soon' | 'valid', string> = {
  expired: 'Expiré',
  soon: 'Bientôt expiré',
  valid: 'Valide',
}

export function DocumentBadge({ status }: { status: 'expired' | 'soon' | 'valid' }) {
  return <Badge tone={documentTones[status]}>{documentStatusLabels[status]}</Badge>
}

export function DocumentStatusBadge({ document }: { document: Document }) {
  const today = new Date().toISOString().slice(0, 10)
  if (!document.expiresAt) return <DocumentBadge status="valid" />
  if (document.expiresAt < today) return <DocumentBadge status="expired" />
  const diff = Math.round(
    (new Date(document.expiresAt).getTime() - new Date(today).getTime()) / 86400000,
  )
  return <DocumentBadge status={diff <= 30 ? 'soon' : 'valid'} />
}

export function DocumentTypeBadge({ document }: { document: Document }) {
  return <Badge tone="primary">{documentTypeLabels[document.type]}</Badge>
}
