const TOKEN_KEY = 'root-taxikz.forge.token'

function read(storage: Storage): string | null {
  try {
    return storage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export const forgeTokenStorage = {
  get(): string | null {
    return read(window.localStorage) ?? read(window.sessionStorage)
  },
  set(token: string, remember = true): void {
    try {
      window.localStorage.removeItem(TOKEN_KEY)
      window.sessionStorage.removeItem(TOKEN_KEY)
      if (remember) window.localStorage.setItem(TOKEN_KEY, token)
      else window.sessionStorage.setItem(TOKEN_KEY, token)
    } catch {
      return
    }
  },
  clear(): void {
    try {
      window.localStorage.removeItem(TOKEN_KEY)
      window.sessionStorage.removeItem(TOKEN_KEY)
    } catch {
      return
    }
  },
}
