import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  FiAlertTriangle,
  FiBell,
  FiCheckCircle,
  FiMessageCircle,
  FiSave,
  FiSend,
} from 'react-icons/fi'
import { useData } from '../../../app/DataProvider'
import { useToast } from '../../../app/ToastProvider'
import {
  getTelegramTransport,
  isTelegramReady,
  openWhatsAppShare,
  sendTelegramTestMessage,
} from '../../../services/breakdown-alerts'

interface AlertForm {
  telegramAlertsEnabled: boolean
  telegramChatId: string
  whatsappRecipient: string
}

export default function AlertSettingsForm() {
  const { db, updateDb, recordAudit } = useData()
  const { notify } = useToast()
  const [form, setForm] = useState<AlertForm>(() => ({
    telegramAlertsEnabled: db.company.telegramAlertsEnabled,
    telegramChatId: db.company.telegramChatId,
    whatsappRecipient: db.company.whatsappRecipient,
  }))
  const [testingTelegram, setTestingTelegram] = useState(false)
  const transport = getTelegramTransport()
  const canTestTelegram = isTelegramReady(form.telegramChatId)

  const onSave = (event: FormEvent) => {
    event.preventDefault()
    const chatId = form.telegramChatId.trim()
    const whatsappRecipient = form.whatsappRecipient.trim()
    if (form.telegramAlertsEnabled && !chatId) {
      return notify('Renseignez l’ID du groupe Telegram.', 'error')
    }

    updateDb((draft) => {
      draft.company = {
        ...draft.company,
        telegramAlertsEnabled: form.telegramAlertsEnabled,
        telegramChatId: chatId,
        whatsappRecipient,
      }
    })
    recordAudit(
      'Modification alertes',
      'Agence',
      db.company.name,
      `${db.company.telegramAlertsEnabled ? 'Telegram activé' : 'Telegram désactivé'} | ${db.company.telegramChatId || '-'} | ${db.company.whatsappRecipient || 'choix manuel'}`,
      `${form.telegramAlertsEnabled ? 'Telegram activé' : 'Telegram désactivé'} | ${chatId || '-'} | ${whatsappRecipient || 'choix manuel'}`,
      'Configuration des destinations d’alerte de panne',
    )
    notify('Les paramètres d’alerte ont été enregistrés.')
  }

  const onTestTelegram = async () => {
    setTestingTelegram(true)
    try {
      await sendTelegramTestMessage(form.telegramChatId)
      notify('Message test envoyé sur Telegram.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Test Telegram impossible.', 'error')
    } finally {
      setTestingTelegram(false)
    }
  }

  const onTestWhatsApp = () => {
    openWhatsAppShare(
      'Test des alertes Root-Taxikz : la configuration WhatsApp fonctionne.',
      form.whatsappRecipient,
    )
  }

  return (
    <form onSubmit={onSave} className="space-y-5 p-5">
      <div className="border border-stroke/70 p-5 dark:border-[#2C303B]">
        <div className="flex items-start gap-3">
          <FiSend className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-dark dark:text-white">Alertes Telegram</h3>
            <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">
              Envoi automatique de chaque déclaration de panne vers le groupe Telegram de l’agence.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <label className="flex items-start gap-3 border border-stroke/70 p-4 dark:border-[#2C303B]">
            <input
              type="checkbox"
              checked={form.telegramAlertsEnabled}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  telegramAlertsEnabled: event.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 rounded border-stroke text-primary"
            />
            <span>
              <span className="block text-sm font-semibold text-dark dark:text-white">
                Activer l’envoi automatique
              </span>
              <span className="mt-0.5 block text-xs text-body dark:text-body-dark">
                Chaque panne déclarée par un propriétaire, un gestionnaire ou un chauffeur sera
                envoyée au groupe configuré.
              </span>
            </span>
          </label>

          <div>
            <label className="label-root">ID du groupe Telegram</label>
            <input
              className="input-root"
              value={form.telegramChatId}
              onChange={(event) =>
                setForm((current) => ({ ...current, telegramChatId: event.target.value }))
              }
              placeholder="-1001234567890"
            />
            <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">
              Créez un groupe Telegram, ajoutez-y le bot de l’agence, puis collez ici l’ID du
              groupe. Un ID de groupe commence généralement par -100.
            </p>
          </div>

          <div className="flex flex-col gap-3 border border-stroke/70 p-4 dark:border-[#2C303B] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-xs leading-relaxed">
              {transport === 'none' && (
                <>
                  <FiAlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" />
                  <span className="text-body dark:text-body-dark">
                    Aucun canal Telegram n’est configuré côté serveur. Un administrateur doit
                    définir VITE_TELEGRAM_RELAY_URL ou VITE_TELEGRAM_BOT_TOKEN.
                  </span>
                </>
              )}
              {transport === 'direct' && (
                <>
                  <FiAlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-warning" />
                  <span className="text-body dark:text-body-dark">
                    Envoi direct actif. Le token du bot est visible dans le navigateur ; le relais
                    est recommandé en production.
                  </span>
                </>
              )}
              {transport === 'relay' && (
                <>
                  <FiCheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
                  <span className="text-body dark:text-body-dark">
                    Relais Telegram configuré.
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onTestTelegram}
              disabled={!canTestTelegram || testingTelegram}
              className="btn-ghost-root disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiBell className="h-4 w-4" />
              {testingTelegram ? 'Test en cours...' : 'Tester Telegram'}
            </button>
          </div>
        </div>
      </div>

      <div className="border border-stroke/70 p-5 dark:border-[#2C303B]">
        <div className="flex items-start gap-3">
          <FiMessageCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-success" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-dark dark:text-white">Partage WhatsApp</h3>
            <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">
              Le bouton WhatsApp reste manuel : l’utilisateur choisit le groupe ou le contact, sauf
              si un numéro fixe est renseigné ci-dessous.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <label className="label-root">Numéro WhatsApp destinataire (optionnel)</label>
          <input
            className="input-root"
            value={form.whatsappRecipient}
            onChange={(event) =>
              setForm((current) => ({ ...current, whatsappRecipient: event.target.value }))
            }
            placeholder="+243970000000"
          />
          <p className="mt-1 text-xs leading-relaxed text-body dark:text-body-dark">
            Laissez vide pour ouvrir WhatsApp avec le message prérempli et laisser l’utilisateur
            choisir le groupe. Si un numéro est renseigné, le bouton ouvre directement cette
            conversation. L’envoi automatique dans un groupe WhatsApp classique n’est pas
            disponible.
          </p>
        </div>

        <div className="mt-4 flex justify-end">
          <button type="button" onClick={onTestWhatsApp} className="btn-ghost-root">
            <FiMessageCircle className="h-4 w-4" />
            Tester WhatsApp
          </button>
        </div>
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn-primary-root">
          <FiSave className="h-4 w-4" />
          Enregistrer les alertes
        </button>
      </div>
    </form>
  )
}
