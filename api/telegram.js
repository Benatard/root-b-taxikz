const TELEGRAM_API = 'https://api.telegram.org'
const MAX_TEXT_LENGTH = 4096

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body)
    } catch {
      return {}
    }
  }
  return {}
}

function allowedOrigins() {
  return (process.env.TELEGRAM_ALLOWED_ORIGIN || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const origins = allowedOrigins()
  const origin = req.headers.origin
  if (origins.length && (!origin || !origins.includes(origin))) {
    res.status(403).json({ error: 'Origin not allowed' })
    return
  }

  const relaySecret = process.env.TELEGRAM_RELAY_SECRET
  if (relaySecret && req.headers['x-relay-secret'] !== relaySecret) {
    res.status(401).json({ error: 'Invalid relay secret' })
    return
  }

  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) {
    res.status(500).json({ error: 'TELEGRAM_BOT_TOKEN is not configured' })
    return
  }

  const body = readBody(req)
  const text = String(body.text ?? '').trim()
  const chatId = String(body.chatId ?? process.env.TELEGRAM_CHAT_ID ?? '').trim()

  if (!text) {
    res.status(400).json({ error: 'Missing text' })
    return
  }
  if (text.length > MAX_TEXT_LENGTH) {
    res.status(400).json({ error: 'Text is too long' })
    return
  }
  if (!chatId) {
    res.status(400).json({ error: 'Missing chatId' })
    return
  }

  try {
    const response = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    })
    const payload = await response.json().catch(() => null)

    if (!response.ok || !payload?.ok) {
      res.status(502).json({
        error: payload?.description || `Telegram request failed (${response.status})`,
      })
      return
    }

    res.status(200).json({ ok: true })
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Telegram request failed',
    })
  }
}
