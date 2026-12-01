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
