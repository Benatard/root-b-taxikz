import { isTelegramAutoSendEnabled, telegramConfig } from '../config/env'
import { breakdownStatusLabels, driverName, severityLabels, vehicleLabel } from '../lib/domain'
import { formatDate, formatNumber } from '../lib/format'
import type { Breakdown, CompanySettings, Driver, Vehicle } from '../types'

const OUTBOX_KEY = 'root-taxikz:telegram-outbox'
const MAX_OUTBOX = 50

interface PendingTelegramAlert {
  key: string
  text: string
  createdAt: string
  attempts: number
  lastError?: string
}

export interface BreakdownAlertInput {
  breakdown: Breakdown
  vehicle?: Vehicle | null
  driver?: Driver | null
  company?: CompanySettings | null
  reportedBy?: string
  link?: string
}

function defaultMaintenanceLink(): string {
  if (typeof window === 'undefined') return ''
  return `${window.location.origin}/app/maintenance`
}

export function buildBreakdownAlertMessage({
  breakdown,
  vehicle,
  driver,
  company,
  reportedBy,
  link,
}: BreakdownAlertInput): string {
  const lines = [
    `NOUVELLE PANNE - ${company?.name || 'ROOT TAXI KOLWEZI'}`,
    '',
    `Véhicule : ${vehicleLabel(vehicle)}`,
    `Chauffeur : ${driverName(driver)}`,
    `Gravité : ${severityLabels[breakdown.severity]}`,
    `Date : ${formatDate(breakdown.reportedAt)}`,
    `Kilométrage : ${formatNumber(breakdown.mileage)} km`,
    `Statut : ${breakdownStatusLabels[breakdown.status]}`,
    '',
    `Description : ${breakdown.description}`,
  ]

  if (breakdown.photo) lines.push(`Photo : ${breakdown.photo}`)
  if (reportedBy) lines.push(`Déclarée par : ${reportedBy}`)

  const ficheLink = link ?? defaultMaintenanceLink()
  if (ficheLink) lines.push('', `Fiche : ${ficheLink}`)

  return lines.join('\n')
}

export function openWhatsAppShare(message: string): void {
  const link = document.createElement('a')
  link.href = `https://wa.me/?text=${encodeURIComponent(message)}`
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.click()
}

function readOutbox(): PendingTelegramAlert[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(OUTBOX_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as PendingTelegramAlert[]) : []
  } catch {
    return []
  }
}

function writeOutbox(items: PendingTelegramAlert[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(items.slice(-MAX_OUTBOX)))
  } catch {
    return
  }
}

async function sendTelegramMessage(text: string): Promise<void> {
  if (telegramConfig.relayUrl) {
    const response = await fetch(telegramConfig.relayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        chatId: telegramConfig.chatId || undefined,
        source: 'root-taxikz',
      }),
    })
    if (!response.ok) {
      throw new Error(`Relais Telegram indisponible (${response.status}).`)
    }
    return
  }

  if (!telegramConfig.botToken || !telegramConfig.chatId) {
    throw new Error('Telegram non configuré.')
  }

  const response = await fetch(
    `https://api.telegram.org/bot${telegramConfig.botToken}/sendMessage`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: telegramConfig.chatId,
        text,
        disable_web_page_preview: true,
      }),
    },
  )
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; description?: string }
    | null

  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.description || `Envoi Telegram impossible (${response.status}).`)
  }
}

let flushing = false

export async function flushTelegramOutbox(): Promise<{ sent: number; failed: number }> {
  if (!isTelegramAutoSendEnabled || flushing || typeof window === 'undefined') {
    return { sent: 0, failed: 0 }
  }

  flushing = true
  let sent = 0
  let failed = 0

  try {
    while (true) {
      const items = readOutbox()
      if (!items.length) break

      const [item, ...rest] = items
      try {
        await sendTelegramMessage(item.text)
        sent += 1
        writeOutbox(rest)
      } catch (error) {
        failed += 1
        writeOutbox([
          {
            ...item,
            attempts: item.attempts + 1,
            lastError: error instanceof Error ? error.message : 'Envoi Telegram impossible.',
          },
          ...rest,
        ])
        break
      }
    }
  } finally {
    flushing = false
  }

  return { sent, failed }
}

export function enqueueTelegramBreakdownAlert(message: string, key: string): boolean {
  if (!isTelegramAutoSendEnabled || typeof window === 'undefined') return false

  const items = readOutbox()
  if (items.some((item) => item.key === key || item.text === message)) return false

  writeOutbox([
    ...items,
    {
      key,
      text: message,
      createdAt: new Date().toISOString(),
      attempts: 0,
    },
  ])
  void flushTelegramOutbox()
  return true
}
