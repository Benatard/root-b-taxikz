import { useMemo, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  FiAlertTriangle,
  FiDatabase,
  FiDownload,
  FiRefreshCw,
  FiSave,
  FiSettings,
  FiUpload,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import PageHeader from '../../../components/ui/PageHeader'
import Tabs from '../../../components/ui/Tabs'
import { formatDateTime, formatNumber, todayISO } from '../../../lib/format'
import { applyDriverDayRule, frequencyLabels } from '../../../lib/domain'
import type { Database, PaymentFrequency } from '../../../types'
import AlertSettingsForm from '../components/AlertSettingsForm'

interface CompanyForm {
  name: string
  legalName: string
  address: string
  phone: string
  email: string
  currency: string
  timezone: string
  receiptPrefix: string
  defaultAmount: string
  defaultFrequency: PaymentFrequency
  /** Jour chauffeur : 1 jour sur N, vide = aucun. */
  defaultDriverDayEvery: string
  /** Appliquer aussi la valeur aux affectations journalières actives. */
  applyDriverDayToActive: boolean
}

export default function SettingsPage() {
  const { db, updateDb, recordAudit, resetDb, importDb } = useData()
  const { notify } = useToast()
  const [tab, setTab] = useState('company')
  const [form, setForm] = useState<CompanyForm>(() => ({
    name: db.company.name,
    legalName: db.company.legalName,
    address: db.company.address,
    phone: db.company.phone,
    email: db.company.email,
    currency: db.company.currency,
    timezone: db.company.timezone,
    receiptPrefix: db.company.receiptPrefix,
    defaultAmount: String(db.company.defaultAmount),
    defaultFrequency: db.company.defaultFrequency,
    defaultDriverDayEvery:
      db.company.defaultDriverDayEvery >= 2 ? String(db.company.defaultDriverDayEvery) : '',
    applyDriverDayToActive: false,
  }))

  const set = <K extends keyof CompanyForm>(key: K, value: CompanyForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const recentAudit = useMemo(() => db.audit.slice(0, 200), [db.audit])

  const onSave = (event: FormEvent) => {
    event.preventDefault()
    if (!form.name.trim()) return notify('Le nom commercial est obligatoire.', 'error')
    if (!form.currency.trim()) return notify('La devise est obligatoire.', 'error')
    const rawDriverDay = form.defaultDriverDayEvery.trim()
    const driverDayEvery = rawDriverDay === '' ? 0 : Math.floor(Number(rawDriverDay))
    if (rawDriverDay !== '' && !(driverDayEvery >= 2)) {
      return notify('Jour chauffeur : indiquez un nombre de 2 ou plus (ou laissez vide).', 'error')
    }
    const previousDriverDay = db.company.defaultDriverDayEvery
    let touched = 0
    let waived = 0
    let restored = 0
    updateDb((draft) => {
      draft.company = {
        ...draft.company,
        name: form.name.trim(),
        legalName: form.legalName.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        currency: form.currency.trim(),
        timezone: form.timezone.trim(),
        receiptPrefix: form.receiptPrefix.trim().toUpperCase() || 'REC',
        defaultAmount: Number(form.defaultAmount) || 0,
        defaultFrequency: form.defaultFrequency,
        defaultDriverDayEvery: driverDayEvery,
      }
      if (form.applyDriverDayToActive) {
        // Même règle pour tous les contrats journaliers en cours ; les échéances
        // déjà payées ne sont jamais modifiées.
        for (const assignment of draft.assignments) {
          if (assignment.status !== 'active' || assignment.frequency !== 'daily') continue
          if (assignment.driverDayEvery === driverDayEvery) continue
          assignment.driverDayEvery = driverDayEvery
          const rule = applyDriverDayRule(draft, assignment)
          touched += 1
          waived += rule.waived
          restored += rule.restored
        }
      }
    })
    if (previousDriverDay !== driverDayEvery || touched > 0) {
      const label = (n: number) => (n >= 2 ? `1 jour sur ${n}` : 'Aucun')
      recordAudit(
        'Jour chauffeur',
        'Agence',
        db.company.name,
        label(previousDriverDay),
        label(driverDayEvery),
        form.applyDriverDayToActive
          ? `Appliqué à ${touched} affectation(s) active(s) : ${waived} échéance(s) annulée(s), ${restored} rétablie(s)`
          : 'Valeur par défaut des nouvelles affectations',
      )
    }
    recordAudit(
      'Modification paramètres',
      'Agence',
      db.company.name,
      db.company.currency,
      form.currency,
      "Mise à jour de la configuration générale",
    )
    notify(
      form.applyDriverDayToActive && touched > 0
        ? `Paramètres enregistrés. Jour chauffeur appliqué à ${touched} affectation(s) : ${waived} échéance(s) annulée(s), ${restored} rétablie(s).`
        : "Les paramètres de l'agence ont été enregistrés.",
    )
    set('applyDriverDayToActive', false)
  }

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `root-taxikz-backup-${todayISO()}.json`
    link.click()
    URL.revokeObjectURL(url)
    notify('Sauvegarde JSON téléchargée.')
  }

  const onImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const data = JSON.parse(text) as Database
      importDb(data)
      notify('La sauvegarde a été restaurée dans Forge.')
    } catch {
      notify('Fichier de sauvegarde invalide.', 'error')
    }
  }

  const onReset = () => {
    const confirmation = window.prompt(
      "Cette action efface toutes les données métier. Les comptes utilisateurs et les paramètres de l'agence sont conservés. Tapez RESTAURER pour confirmer.",
    )
    if (confirmation !== 'RESTAURER') return
    try {
      resetDb()
      notify('La base métier a été vidée.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Réinitialisation impossible.', 'error')
    }
  }

  return (
    <div className="reveal">
      <PageHeader
        eyebrow="Administration"
        title="Paramètres"
        subtitle="Configuration de l'agence, alertes, sauvegardes et journal d'audit."
      />

      <div className="card-root">
        <div className="border-b border-stroke/70 p-4 dark:border-[#353E4D]">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { key: 'company', label: 'Agence' },
              { key: 'alerts', label: 'Alertes' },
              { key: 'backup', label: 'Sauvegardes' },
              { key: 'audit', label: "Journal d'audit", count: db.audit.length },
            ]}
          />
        </div>

        {tab === 'company' && (
          <form onSubmit={onSave} className="space-y-5 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label-root">Nom commercial *</label>
                <input
                  className="input-root"
                  value={form.name}
                  onChange={(event) => set('name', event.target.value)}
                />
              </div>
              <div>
                <label className="label-root">Raison sociale</label>
                <input
                  className="input-root"
                  value={form.legalName}
                  onChange={(event) => set('legalName', event.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-root">Adresse</label>
                <input
                  className="input-root"
                  value={form.address}
                  onChange={(event) => set('address', event.target.value)}
                />
              </div>
              <div>
                <label className="label-root">Téléphone</label>
                <input
                  className="input-root"
                  value={form.phone}
                  onChange={(event) => set('phone', event.target.value)}
                />
              </div>
              <div>
                <label className="label-root">Email</label>
                <input
                  type="email"
                  className="input-root"
                  value={form.email}
                  onChange={(event) => set('email', event.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="label-root">Devise</label>
                <input
                  className="input-root"
                  value={form.currency}
                  onChange={(event) => set('currency', event.target.value)}
                />
              </div>
              <div>
                <label className="label-root">Fuseau horaire</label>
                <input
                  className="input-root"
                  value={form.timezone}
                  onChange={(event) => set('timezone', event.target.value)}
                />
              </div>
              <div>
                <label className="label-root">Préfixe des reçus</label>
                <input
                  className="input-root"
                  value={form.receiptPrefix}
                  onChange={(event) => set('receiptPrefix', event.target.value)}
                />
              </div>
              <div>
                <label className="label-root">Montant de versement par défaut</label>
                <input
                  type="number"
                  className="input-root"
                  value={form.defaultAmount}
                  onChange={(event) => set('defaultAmount', event.target.value)}
                />
              </div>
              <div>
                <label className="label-root">Fréquence par défaut</label>
                <select
                  className="input-root"
                  value={form.defaultFrequency}
                  onChange={(event) =>
                    set('defaultFrequency', event.target.value as PaymentFrequency)
                  }
                >
                  {(Object.keys(frequencyLabels) as PaymentFrequency[]).map((frequency) => (
                    <option key={frequency} value={frequency}>
                      {frequencyLabels[frequency]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-root">Jour chauffeur (1 jour sur N)</label>
                <input
                  type="number"
                  min={2}
                  className="input-root"
                  placeholder="Aucun"
                  value={form.defaultDriverDayEvery}
                  onChange={(event) => set('defaultDriverDayEvery', event.target.value)}
                />
                <p className="mt-1 text-[11px] text-body dark:text-body-dark">
                  {Math.floor(Number(form.defaultDriverDayEvery)) >= 2
                    ? `${Math.floor(Number(form.defaultDriverDayEvery)) - 1} jour(s) pour l’agence, le ${Math.floor(Number(form.defaultDriverDayEvery))}e pour le chauffeur (journalier, compté depuis le début du contrat).`
                    : 'Vide : pas de jour réservé au chauffeur.'}
                </p>
              </div>
              <div className="flex items-start sm:pt-7">
                <label className="flex cursor-pointer items-start gap-2.5 text-sm text-black dark:text-white">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-primary"
                    checked={form.applyDriverDayToActive}
                    onChange={(event) => set('applyDriverDayToActive', event.target.checked)}
                  />
                  <span>
                    Appliquer aussi aux affectations journalières en cours
                    <span className="block text-[11px] text-body dark:text-body-dark">
                      Sinon, seules les nouvelles affectations reçoivent cette valeur. Les échéances déjà payées ne changent pas.
                    </span>
                  </span>
                </label>
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" className="btn-primary-root">
                <FiSave className="h-4 w-4" />
                Enregistrer les paramètres
              </button>
            </div>
          </form>
        )}

        {tab === 'alerts' && <AlertSettingsForm />}

        {tab === 'backup' && (
          <div className="space-y-5 p-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="border border-stroke/70 p-5 dark:border-[#353E4D]">
                <FiDownload className="h-6 w-6 text-primary" />
                <h3 className="mt-3 text-sm font-bold text-dark dark:text-white">
                  Exporter la base
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">
                  Téléchargez une sauvegarde JSON complète : chauffeurs, véhicules, versements,
                  dépenses, documents et journal d'audit.
                </p>
                <button type="button" onClick={exportBackup} className="btn-primary-root mt-4">
                  <FiDatabase className="h-4 w-4" />
                  Télécharger la sauvegarde
                </button>
              </div>

              <div className="border border-stroke/70 p-5 dark:border-[#353E4D]">
                <FiUpload className="h-6 w-6 text-success" />
                <h3 className="mt-3 text-sm font-bold text-dark dark:text-white">
                  Restaurer une sauvegarde
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">
                  Le fichier doit être une sauvegarde Root-Taxikz valide. Les données actuelles
                  seront remplacées dans Forge.
                </p>
                <label className="btn-ghost-root mt-4 cursor-pointer">
                  <FiUpload className="h-4 w-4" />
                  Choisir un fichier JSON
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={onImport}
                  />
                </label>
              </div>
            </div>

            <div className="border border-danger/30 bg-danger/5 p-5">
              <div className="flex items-start gap-3">
                <FiAlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-danger" />
                <div>
                  <h3 className="text-sm font-bold text-dark dark:text-white">
                    Réinitialiser la base
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">
                    Cette action efface toutes les données métier. Les comptes utilisateurs et les
                    paramètres de l'agence sont conservés. Elle est irréversible : exportez d'abord
                    une sauvegarde.
                  </p>
                  <button type="button" onClick={onReset} className="btn-danger-root mt-4">
                    <FiRefreshCw className="h-4 w-4" />
                    Réinitialiser les données
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              {[
                ['Chauffeurs', db.drivers.length],
                ['Véhicules', db.vehicles.length],
                ['Versements', db.payments.length],
                ['Dépenses', db.expenses.length],
                ['Affectations', db.assignments.length],
                ['Documents', db.documents.length],
                ['Écritures audit', db.audit.length],
                ['Version', db.version],
              ].map(([label, value]) => (
                <div
                  key={String(label)}
                  className="border border-stroke/70 p-3 dark:border-[#353E4D]"
                >
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-body dark:text-body-dark">
                    {label}
                  </p>
                  <p className="mt-1 text-sm font-bold text-dark dark:text-white">
                    {formatNumber(Number(value))}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <div className="overflow-x-auto">
            <table className="table-root">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Utilisateur</th>
                  <th>Action</th>
                  <th>Entité</th>
                  <th>Ancienne valeur</th>
                  <th>Nouvelle valeur</th>
                  <th>Motif</th>
                </tr>
              </thead>
              <tbody>
                {recentAudit.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-sm text-body dark:text-body-dark">
                      Aucune entrée d'audit.
                    </td>
                  </tr>
                )}
                {recentAudit.map((entry) => {
                  const actor = db.users.find((user) => user.id === entry.userId)
                  return (
                    <tr key={entry.id}>
                      <td className="whitespace-nowrap text-xs">{formatDateTime(entry.date)}</td>
                      <td className="text-xs text-body dark:text-body-dark">
                        {actor?.name ?? 'Système'}
                      </td>
                      <td className="text-xs font-semibold text-dark dark:text-white">
                        {entry.action}
                      </td>
                      <td className="text-xs">{entry.entity}</td>
                      <td
                        className="max-w-[160px] truncate text-xs text-body dark:text-body-dark"
                        title={entry.oldValue}
                      >
                        {entry.oldValue || '—'}
                      </td>
                      <td
                        className="max-w-[160px] truncate text-xs text-body dark:text-body-dark"
                        title={entry.newValue}
                      >
                        {entry.newValue || '—'}
                      </td>
                      <td
                        className="max-w-[220px] truncate text-xs text-body dark:text-body-dark"
                        title={entry.reason}
                      >
                        {entry.reason || '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs text-body dark:text-body-dark">
        <FiSettings className="h-4 w-4" />
        Forge Console — version {db.version} — {formatNumber(db.audit.length)} entrée(s) d'audit
      </div>
    </div>
  )
}
