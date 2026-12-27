import type { Database, Payment } from '../types'
import {
  driverName,
  formatPeriodLabel,
  getDriver,
  getVehicle,
  methodLabels,
  receiptBase,
  vehicleLabel,
} from './domain'
import { formatDateTime, formatMoney } from './format'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Imprime un reçu. Un versement réparti sur plusieurs échéances (même numéro de
 * base) est passé en tableau et sort sur un seul reçu avec le détail des périodes.
 */
export function openReceipt(input: Payment | Payment[], db: Database): void {
  const group = Array.isArray(input) ? input : [input]
  if (group.length === 0) return
  const payment = group[0]
  const receiptNumber = group.length > 1 ? receiptBase(payment.receiptNumber) : payment.receiptNumber
  const total = group.reduce((sum, item) => sum + item.amount, 0)
  const remainingAfter = group.reduce((sum, item) => sum + item.remainingAfter, 0)
  const driver = getDriver(db, payment.driverId)
  const vehicle = getVehicle(db, payment.vehicleId)
  const company = db.company
  const win = window.open('', '_blank', 'width=820,height=920')
  if (!win) return

  const rows = [
    ['Reçu n°', receiptNumber],
    ['Date', formatDateTime(payment.date)],
    ['Chauffeur', driverName(driver)],
    ['Véhicule', vehicleLabel(vehicle)],
    ...(group.length === 1 ? [['Période', formatPeriodLabel(payment.periodLabel)]] : []),
    ['Mode de paiement', methodLabels[payment.method]],
    ['Référence', payment.reference || '—'],
  ]

  win.document.write(`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Reçu ${escapeHtml(receiptNumber)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; font-family: 'Segoe UI', Arial, sans-serif; color: #121723; background: #fff; }
  .sheet { max-width: 680px; margin: 0 auto; border: 1px solid #dfe4ee; padding: 36px; }
  .head { display: flex; justify-content: space-between; gap: 24px; border-bottom: 3px solid #4A6CF7; padding-bottom: 18px; }
  .brand { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
  .brand span { color: #4A6CF7; }
  .logo { display: block; height: 52px; width: auto; margin-bottom: 8px; }
  .muted { color: #788293; font-size: 12px; line-height: 1.6; }
  .title { text-align: right; }
  .title h1 { margin: 0; font-size: 18px; text-transform: uppercase; letter-spacing: 0.12em; }
  .title p { margin: 4px 0 0; font-size: 12px; color: #788293; }
  table { width: 100%; border-collapse: collapse; margin-top: 26px; }
  td { padding: 10px 0; border-bottom: 1px solid #eef1f7; font-size: 13px; vertical-align: top; }
  td:first-child { color: #788293; width: 42%; }
  td:last-child { text-align: right; font-weight: 600; }
  table.detail { margin-top: 12px; }
  table.detail td:first-child { color: #121723; }
  .amount { margin-top: 26px; background: #f4f6fd; border: 1px solid #dbe3fb; padding: 18px 20px; display: flex; justify-content: space-between; align-items: center; }
  .amount span { font-size: 12px; text-transform: uppercase; letter-spacing: 0.12em; color: #4A6CF7; font-weight: 700; }
  .amount strong { font-size: 24px; }
  .note { margin-top: 18px; font-size: 12px; color: #788293; }
  .sign { display: flex; justify-content: space-between; margin-top: 56px; gap: 40px; font-size: 12px; color: #788293; }
  .sign div { flex: 1; border-top: 1px solid #c9d1e1; padding-top: 8px; text-align: center; }
  .print { margin: 24px auto 0; display: block; padding: 10px 22px; background: #4A6CF7; color: #fff; border: 0; font-weight: 700; cursor: pointer; }
  @media print { .print { display: none; } body { padding: 0; } .sheet { border: 0; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <img class="logo" src="${window.location.origin}/logo-light.png" alt="Root Taxikz, agence de transport" />
        <div class="muted">
          ${escapeHtml(company.legalName)}<br />
          ${escapeHtml(company.address)}<br />
          ${escapeHtml(company.phone)} · ${escapeHtml(company.email)}
        </div>
      </div>
      <div class="title">
        <h1>Reçu de versement</h1>
        <p>${escapeHtml(receiptNumber)}</p>
      </div>
    </div>
    <table>
      ${rows
        .map(
          ([label, value]) =>
            `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`,
        )
        .join('')}
    </table>
    ${
      group.length > 1
        ? `<table class="detail">
      <tr><td colspan="2"><strong>Répartition sur ${group.length} échéances</strong></td></tr>
      ${group
        .map(
          (item) =>
            `<tr><td>${escapeHtml(formatPeriodLabel(item.periodLabel))}</td><td>${escapeHtml(formatMoney(item.amount, company.currency))}</td></tr>`,
        )
        .join('')}
    </table>`
        : ''
    }
    <div class="amount">
      <span>Montant reçu</span>
      <strong>${escapeHtml(formatMoney(total, company.currency))}</strong>
    </div>
    <p class="note">
      Reste à payer sur ${group.length > 1 ? 'ces échéances' : 'cette échéance'} après ce versement :
      <strong>${escapeHtml(formatMoney(remainingAfter, company.currency))}</strong>.
      ${payment.note ? `<br />Note : ${escapeHtml(payment.note)}` : ''}
    </p>
    <div class="sign">
      <div>Signature du chauffeur</div>
      <div>Cachet de l’agence</div>
    </div>
    <button class="print" onclick="window.print()">Imprimer le reçu</button>
  </div>
</body>
</html>`)
  win.document.close()
  win.focus()
}
