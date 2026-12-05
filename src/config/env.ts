const env = import.meta.env

export const forgeConfig = {
  apiUrl: (env.VITE_FORGE_API_URL?.trim() || 'https://forgeconsole.app/api/public/v1').replace(
    /\/+$/,
    '',
  ),
  projectKey: env.VITE_FORGE_PROJECT_KEY?.trim() || '',
  apiKey: env.VITE_FORGE_API_KEY?.trim() || '',
} as const

export const isForgeConfigured = Boolean(forgeConfig.projectKey && forgeConfig.apiKey)

const telegramAutoSend = env.VITE_TELEGRAM_AUTO_SEND?.trim().toLowerCase()

export const telegramConfig = {
  relayUrl: (env.VITE_TELEGRAM_RELAY_URL?.trim() || '').replace(/\/+$/, ''),
  relaySecret: env.VITE_TELEGRAM_RELAY_SECRET?.trim() || '',
  botToken: env.VITE_TELEGRAM_BOT_TOKEN?.trim() || '',
  chatId: env.VITE_TELEGRAM_CHAT_ID?.trim() || '',
  autoSend: telegramAutoSend !== 'false',
} as const

export const isTelegramConfigured = Boolean(
  telegramConfig.relayUrl || (telegramConfig.botToken && telegramConfig.chatId),
)

export const isTelegramAutoSendEnabled = isTelegramConfigured && telegramConfig.autoSend
