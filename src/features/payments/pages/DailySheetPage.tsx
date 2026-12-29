import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiCheckSquare,
  FiDollarSign,
  FiList,
  FiLock,
  FiPrinter,
  FiSearch,
  FiSquare,
  FiUsers,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader from '../../../components/ui/PageHeader'
import StatCard from '../../../components/ui/StatCard'
import {
  driverName,
  getDayCashFlow,
  getDayCashSession,
  getOpeningCash,
  localDayKey,
} from '../../../lib/domain'
import { formatDate, formatMoney, formatNumber } from '../../../lib/format'
import { buildDaySheetRows } from '../../../lib/daySheet'
import type { SheetRow } from '../../../lib/daySheet'
import { can } from '../../../lib/permissions'
import { openReceipt } from '../../../lib/receipt'
import type { PaymentMethod } from '../../../types'

interface LineEdit {
  checked?: boolean
  amount?: string
  method?: PaymentMethod
}

interface LineState {
  checked: boolean
  amount: string
  method: PaymentMethod
}

export default function DailySheetPage() {
  const { db, currentUser, validateDay } = useData()
  const { notify } = useToast()
  const canRecord = currentUser ? can(currentUser.role, 'payments.record') : false
  const currency = db.company.currency
  const today = localDayKey(new Date())

  const [day, setDay] = useState(today)
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [edits, setEdits] = useState<Record<string, LineEdit>>({})
  const [openingInput, setOpeningInput] = useState<string | null>(null)
  const [realInput, setRealInput] = useState<string | null>(null)
  const [cashNote, setCashNote] = useState<string | null>(null)

  const session = getDayCashSession(db, day)
  const validated = Boolean(session)

  const changeDay = (value: string) => {
    if (!value || value > today) return
    setDay(value)
    setEdits({})
    setOpeningInput(null)
    setRealInput(null)
    setCashNote(null)
  }

  const rows = useMemo(() => buildDaySheetRows(db, day, showAll), [db, day, showAll])

  /** État d'une ligne : ce qui est enregistré, modifié par la saisie en cours. */
  const lineOf = (row: SheetRow): LineState => {
    const edit = edits[row.assignment.id] ?? {}
    const base: LineState = row.saved.length
      ? { checked: true, amount: String(row.savedTotal), method: row.saved[0].method }
      : { checked: false, amount: row.expected > 0 ? String(row.expected) : '', method: 'cash' }
    return {
      checked: edit.checked ?? base.checked,
      amount: edit.amount ?? base.amount,
      method: edit.method ?? base.method,
    }
  }

  const amountOf = (line: LineState) => (line.checked ? Number(line.amount) || 0 : 0)

  const isChanged = (row: SheetRow, line: LineState) => {
    const amount = amountOf(line)
    if (amount !== row.savedTotal) return true
    return amount > 0 && row.saved.some((payment) => payment.method !== line.method)
  }

  const edit = (row: SheetRow, patch: LineEdit) => {
    setEdits((current) => ({
      ...current,
      [row.assignment.id]: { ...current[row.assignment.id], ...patch },
    }))
  }

  const setAll = (checked: boolean) => {
    setEdits((current) => {
      const next = { ...current }
      for (const row of rows) {
        // Jour chauffeur : rien n'est dû, on ne le coche pas en masse.
        if (checked && row.driverDay && !row.saved.length) continue
        next[row.assignment.id] = { ...next[row.assignment.id], checked }
      }
      return next
    })
  }

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return rows
    return rows.filter((row) =>
      [driverName(row.driver), row.vehicle?.plate ?? '', row.assignment.number]
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
  }, [rows, search])

  const lines = rows.map((row) => ({ row, line: lineOf(row) }))
  const totals = lines.reduce(
    (acc, { row, line }) => {
      const amount = amountOf(line)
      acc.expected += row.expected
      acc.received += amount
      if (line.method === 'cash') acc.cash += amount
      if (line.checked) acc.paidCount += 1
      else if (row.expected > 0) acc.missingCount += 1
      if (isChanged(row, line)) acc.changes += 1
      return acc
    },
    { expected: 0, received: 0, cash: 0, paidCount: 0, missingCount: 0, changes: 0 },
  )

  // Caisse : les versements de la feuille remplacent ceux déjà enregistrés ce jour.
  const sheetAssignments = new Set(rows.map((row) => row.assignment.id))
  const otherFlow = getDayCashFlow(db, day, sheetAssignments)
  const opening = openingInput !== null ? Number(openingInput) || 0 : getOpeningCash(db, day)
  const theoretical = opening + otherFlow.cashIn + totals.cash - otherFlow.cashOut
  const real =
    realInput !== null && realInput !== ''
      ? Number(realInput) || 0
      : validated && !totals.changes && openingInput === null
        ? (session?.realAmount ?? theoretical)
        : theoretical
  const note = cashNote ?? session?.note ?? ''

  const submit = () => {
    if (!canRecord) return
    for (const { row, line } of lines) {
      if (line.checked && !(Number(line.amount) > 0)) {
        notify(`${driverName(row.driver)} : saisissez le montant versé ou décochez la ligne.`, 'error')
        return
      }
    }
    const missing = totals.missingCount
    const message = validated
      ? `Enregistrer les corrections de la journée du ${formatDate(day)} ?`
      : `Valider la journée du ${formatDate(day)} ?\n\n` +
        `${totals.paidCount} chauffeur(s) ont versé ${formatMoney(totals.received, currency)}.` +
        (missing ? `\n${missing} chauffeur(s) n'ont rien versé : leur montant reste en dette.` : '') +
        `\nCaisse comptée : ${formatMoney(real, currency)}.`
    if (!window.confirm(message)) return

    try {
      const result = validateDay({
        date: day,
        lines: lines.map(({ row, line }) => ({
          assignmentId: row.assignment.id,
          amount: amountOf(line),
          method: line.method,
        })),
        cash: {
          openingAmount: opening,
          realAmount: realInput !== null && realInput !== '' ? Number(realInput) || 0 : real,
          note: note.trim(),
        },
      })
      setEdits({})
      setOpeningInput(null)
      setRealInput(null)
      setCashNote(null)
      notify(
        validated
          ? `Journée du ${formatDate(day)} corrigée : ${result.corrected + result.recorded} ligne(s) modifiée(s).`
          : `Journée du ${formatDate(day)} validée : ${formatMoney(result.total, currency)} encaissé, caisse clôturée.`,
      )
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Validation impossible.', 'error')
    }
  }

  const validatedBy = session ? db.users.find((user) => user.id === session.userId) : undefined

  const renderState = (row: SheetRow, line: LineState) => {
    const changed = isChanged(row, line)
    const amount = amountOf(line)
    return (
      <>
        {changed ? (
          <span className="font-semibold text-warning">
            {row.saved.length ? 'Correction' : amount > 0 ? 'À valider' : '—'}
          </span>
        ) : row.saved.length ? (
          <span className="inline-flex items-center gap-2 font-semibold text-success">
            Enregistré
            <button
              type="button"
              className="btn-icon"
              title="Imprimer le reçu"
              onClick={() => openReceipt(row.saved, db)}
            >
              <FiPrinter className="h-3.5 w-3.5" />
            </button>
          </span>
        ) : row.driverDay ? (
          <span className="font-semibold text-primary" title="La recette de ce jour appartient au chauffeur">
            Jour chauffeur
          </span>
        ) : row.expected > 0 ? (
          <span className="text-danger">Non versé</span>
        ) : (
          '—'
        )}
        {line.checked && amount > 0 && row.expected > 0 && amount !== row.expected && (
          <span className="block text-body dark:text-body-dark">
            {amount < row.expected
              ? `${formatMoney(row.expected - amount, currency)} en dette`
              : `${formatMoney(amount - row.expected, currency)} sur les retards`}
          </span>
        )}
      </>
    )
  }

  return (
    <div className="reveal pb-24">
      <PageHeader
        eyebrow="Finances"
        title="Versements du jour"
        subtitle="Cochez les chauffeurs qui ont versé, corrigez le montant si besoin, puis validez la journée en une fois. La caisse du jour est clôturée à la validation."
        actions={
          <>
            <input
              type="date"
              className="input-root w-44"
              value={day}
              max={today}
              onChange={(event) => changeDay(event.target.value)}
              aria-label="Journée"
            />
            <Link to="/app/versements" className="btn-ghost-root">
              <FiList className="h-4 w-4" />
              Historique
            </Link>
          </>
        }
      />

      {validated ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 border border-success/30 bg-success/5 px-4 py-3 text-xs text-dark dark:text-white">
          <FiLock className="h-4 w-4 text-success" />
          <span>
            <strong>Journée validée</strong>
            {validatedBy ? ` par ${validatedBy.name}` : ''}. Vous pouvez encore corriger les
            lignes puis cliquer sur « Enregistrer les corrections ».
          </span>
        </div>
      ) : (
        day < today && (
          <div className="mb-4 flex items-center gap-2 border border-warning/30 bg-warning/5 px-4 py-3 text-xs text-dark dark:text-white">
            <FiAlertTriangle className="h-4 w-4 text-warning" />
            Cette journée passée n’a pas encore été validée.
          </div>
        )
      )}

      <div className="stat-grid mb-6 grid-cols-2 xl:grid-cols-4">
        <StatCard label="Attendu ce jour" value={formatMoney(totals.expected, currency)} icon={FiDollarSign} tone="primary" />
        <StatCard label="Versé (coché)" value={formatMoney(totals.received, currency)} icon={FiCheckCircle} tone="success" hint={`${formatNumber(totals.paidCount)} chauffeur(s)`} />
        <StatCard label="N’ont pas versé" value={formatNumber(totals.missingCount)} icon={FiUsers} tone="danger" hint="Restent en dette" />
        <StatCard label="Caisse théorique" value={formatMoney(theoretical, currency)} icon={FiDollarSign} tone="neutral" hint="Espèces en fin de journée" />
      </div>

      <div className="card-root">
        <div className="grid grid-cols-1 gap-3 border-b border-stroke/70 p-4 dark:border-[#353E4D] lg:grid-cols-[1fr_auto_auto] lg:items-center">
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-body" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un chauffeur, une plaque..."
              className="input-root pl-9"
            />
          </div>
          {canRecord && (
            <div className="flex gap-2">
              <button type="button" className="btn-ghost-root px-3 text-[13px]" onClick={() => setAll(true)}>
                <FiCheckSquare className="h-3.5 w-3.5" />
                Tout cocher
              </button>
              <button type="button" className="btn-ghost-root px-3 text-[13px]" onClick={() => setAll(false)}>
                <FiSquare className="h-3.5 w-3.5" />
                Tout décocher
              </button>
            </div>
          )}
          <label className="flex items-center gap-2 text-xs font-semibold text-body dark:text-body-dark">
            <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
            Afficher toutes les affectations actives
          </label>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={FiCheckCircle}
            title="Aucun versement attendu ce jour"
            description="Aucune échéance ne tombe à cette date. Cochez « Afficher toutes les affectations actives » pour saisir un versement quand même."
          />
        ) : (
          <>
          <div className="hidden overflow-x-auto md:block">
            <table className="table-root">
              <thead>
                <tr>
                  <th className="w-10">Versé</th>
                  <th>Chauffeur</th>
                  <th className="text-right">Attendu</th>
                  <th className="text-right">Retards avant</th>
                  <th>Montant reçu</th>
                  <th>Mode</th>
                  <th>État</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const line = lineOf(row)
                  return (
                    <tr key={row.assignment.id} className={line.checked ? '' : 'opacity-80'}>
                      <td>
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          checked={line.checked}
                          disabled={!canRecord}
                          onChange={(event) => edit(row, { checked: event.target.checked })}
                          aria-label={`${driverName(row.driver)} a versé`}
                        />
                      </td>
                      <td>
                        <p className="text-xs font-semibold text-dark dark:text-white">{driverName(row.driver)}</p>
                        <p className="text-[11px] text-body dark:text-body-dark">
                          {row.vehicle?.plate ?? '—'} · {row.assignment.number}
                        </p>
                      </td>
                      <td className="text-right text-xs">{formatMoney(row.expected, currency)}</td>
                      <td className="text-right text-xs">
                        {row.arrears > 0 ? (
                          <span className="font-semibold text-danger">{formatMoney(row.arrears, currency)}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          className="input-root w-32 py-1.5 text-xs"
                          value={line.amount}
                          disabled={!canRecord}
                          onChange={(event) =>
                            edit(row, { amount: event.target.value, checked: event.target.value !== '' })
                          }
                          aria-label={`Montant versé par ${driverName(row.driver)}`}
                        />
                      </td>
                      <td>
                        <select
                          className="input-root w-36 py-1.5 text-xs"
                          value={line.method}
                          disabled={!canRecord}
                          onChange={(event) => edit(row, { method: event.target.value as PaymentMethod })}
                        >
                          <option value="cash">Espèces</option>
                          <option value="mobile">Mobile Money</option>
                          <option value="transfer">Virement</option>
                          <option value="other">Autre</option>
                        </select>
                      </td>
                      <td className="whitespace-nowrap text-[11px]">
                        {renderState(row, line)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-stroke/70 dark:divide-[#353E4D] md:hidden">
            {visible.map((row) => {
              const line = lineOf(row)
              return (
                <li key={row.assignment.id} className={`p-4 ${line.checked ? 'bg-primary/[0.03]' : ''}`}>
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-5 w-5 flex-shrink-0"
                      checked={line.checked}
                      disabled={!canRecord}
                      onChange={(event) => edit(row, { checked: event.target.checked })}
                      aria-label={`${driverName(row.driver)} a versé`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-dark dark:text-white">{driverName(row.driver)}</span>
                      <span className="block text-[11px] text-body dark:text-body-dark">
                        {row.vehicle?.plate ?? '—'} · {row.assignment.number}
                      </span>
                    </span>
                    <span className="flex-shrink-0 text-right">
                      <span className="block text-sm font-bold text-dark dark:text-white">
                        {formatMoney(row.expected, currency)}
                      </span>
                      {row.arrears > 0 && (
                        <span className="block text-[11px] font-semibold text-danger">
                          + {formatMoney(row.arrears, currency)} de retard
                        </span>
                      )}
                    </span>
                  </label>
                  <div className="mt-3 grid grid-cols-2 gap-2 pl-8">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      className="input-root py-2 text-sm"
                      value={line.amount}
                      disabled={!canRecord}
                      onChange={(event) => edit(row, { amount: event.target.value, checked: event.target.value !== '' })}
                      aria-label={`Montant versé par ${driverName(row.driver)}`}
                    />
                    <select
                      className="input-root py-2 text-sm"
                      value={line.method}
                      disabled={!canRecord}
                      onChange={(event) => edit(row, { method: event.target.value as PaymentMethod })}
                      aria-label={`Mode de paiement de ${driverName(row.driver)}`}
                    >
                      <option value="cash">Espèces</option>
                      <option value="mobile">Mobile Money</option>
                      <option value="transfer">Virement</option>
                      <option value="other">Autre</option>
                    </select>
                  </div>
                  <div className="mt-2 pl-8 text-[11px]">{renderState(row, line)}</div>
                </li>
              )
            })}
          </ul>
          </>
        )}
      </div>

      <div className="card-root mt-6 p-4">
        <p className="mb-3 text-sm font-bold text-dark dark:text-white">Caisse de la journée</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label-root">Fond de caisse ({currency})</label>
            <input
              type="number"
              className="input-root"
              value={openingInput ?? String(opening)}
              disabled={!canRecord}
              onChange={(event) => setOpeningInput(event.target.value)}
            />
          </div>
          <div>
            <p className="label-root">Entrées en espèces</p>
            <p className="py-2 text-sm font-semibold text-success">
              + {formatMoney(otherFlow.cashIn + totals.cash, currency)}
            </p>
          </div>
          <div>
            <p className="label-root">Sorties en espèces</p>
            <p className="py-2 text-sm font-semibold text-danger">− {formatMoney(otherFlow.cashOut, currency)}</p>
          </div>
          <div>
            <label className="label-root">Montant compté ({currency})</label>
            <input
              type="number"
              className="input-root"
              value={realInput ?? String(real)}
              disabled={!canRecord}
              onChange={(event) => setRealInput(event.target.value)}
            />
          </div>
          <div>
            <p className="label-root">Écart</p>
            <p className={`py-2 text-sm font-bold ${real - theoretical === 0 ? 'text-success' : 'text-danger'}`}>
              {formatMoney(real - theoretical, currency)}
            </p>
          </div>
        </div>
        <div className="mt-4">
          <label className="label-root">Note de caisse</label>
          <input
            className="input-root"
            value={note}
            disabled={!canRecord}
            onChange={(event) => setCashNote(event.target.value)}
            placeholder="Explication d’un écart, remarque..."
          />
        </div>
        {session && (
          <p className="mt-3 text-[11px] text-body dark:text-body-dark">
            Dernière clôture enregistrée : {formatMoney(session.realAmount, currency)} compté,
            écart {formatMoney(session.difference, currency)}.
          </p>
        )}
      </div>

      {/* Portail : l'animation .reveal de la page crée un bloc conteneur qui
          décalerait cette barre « fixed » au lieu de la coller au bas de l'écran. */}
      {canRecord &&
        createPortal(
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stroke/70 bg-white/95 py-3 shadow-[0_-8px_24px_rgba(18,23,35,0.06)] backdrop-blur dark:border-[#353E4D] dark:bg-[#232A36]/95 lg:left-[268px]">
          <div className="page-container flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-body dark:text-body-dark">
              {formatNumber(totals.paidCount)} versé(s) ·{' '}
              <strong className="text-dark dark:text-white">{formatMoney(totals.received, currency)}</strong>
              {totals.changes > 0 && ` · ${totals.changes} ligne(s) modifiée(s)`}
            </p>
            <button
              type="button"
              className="btn-primary-root"
              onClick={submit}
              disabled={validated && totals.changes === 0 && openingInput === null && realInput === null && cashNote === null}
            >
              <FiCheckCircle className="h-4 w-4" />
              {validated ? 'Enregistrer les corrections' : 'Valider la journée'}
            </button>
          </div>
        </div>,
          document.body,
        )}
    </div>
  )
}
