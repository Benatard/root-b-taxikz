import type { Database } from '../types'

export function uid(_prefix = ''): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function pad(value: number, length = 4): string {
  return String(value).padStart(length, '0')
}

export function nextDriverCode(drivers: Database['drivers']): string {
  const max = drivers.reduce((acc, driver) => {
    const match = /CHF-(\d+)/.exec(driver.code)
    return match ? Math.max(acc, Number(match[1])) : acc
  }, 0)
  return `CHF-${pad(max + 1)}`
}

export function nextVehicleCode(vehicles: Database['vehicles']): string {
  const max = vehicles.reduce((acc, vehicle) => {
    const match = /VH-(\d+)/.exec(vehicle.code)
    return match ? Math.max(acc, Number(match[1])) : acc
  }, 0)
  return `VH-${pad(max + 1)}`
}

export function nextAssignmentNumber(assignments: Database['assignments']): string {
  const year = new Date().getFullYear()
  const max = assignments.reduce((acc, assignment) => {
    const match = /AFF-\d{4}-(\d+)/.exec(assignment.number)
    return match ? Math.max(acc, Number(match[1])) : acc
  }, 0)
  return `AFF-${year}-${pad(max + 1)}`
}

export function nextReceiptNumber(payments: Database['payments'], prefix: string): string {
  const year = new Date().getFullYear()
  const max = payments.reduce((acc, payment) => {
    const match = new RegExp(`${prefix}-\\d{4}-(\\d+)`).exec(payment.receiptNumber)
    return match ? Math.max(acc, Number(match[1])) : acc
  }, 0)
  return `${prefix}-${year}-${pad(max + 1)}`
}

export function nextExpenseReference(expenses: Database['expenses']): string {
  const year = new Date().getFullYear()
  const max = expenses.reduce((acc, expense) => {
    const match = /DEP-\d{4}-(\d+)/.exec(expense.reference)
    return match ? Math.max(acc, Number(match[1])) : acc
  }, 0)
  return `DEP-${year}-${pad(max + 1)}`
}

export function nextAdvanceReference(advances: Database['advances']): string {
  const year = new Date().getFullYear()
  const max = advances.reduce((acc, advance) => {
    const match = /AV-\d{4}-(\d+)/.exec(advance.reference)
    return match ? Math.max(acc, Number(match[1])) : acc
  }, 0)
  return `AV-${year}-${pad(max + 1)}`
}
