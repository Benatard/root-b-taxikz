import { useState } from 'react'

const PAGE_SIZE = 30

/**
 * Affichage progressif d'une longue liste. `resetKey` résume les filtres : quand
 * il change, on revient à la première page.
 */
export function usePaged<T>(items: T[], resetKey: string, pageSize = PAGE_SIZE) {
  const [state, setState] = useState({ key: resetKey, limit: pageSize })
  const limit = state.key === resetKey ? state.limit : pageSize
  return {
    visible: items.slice(0, limit),
    total: items.length,
    hasMore: items.length > limit,
    showMore: () => setState({ key: resetKey, limit: limit + pageSize }),
    showAll: () => setState({ key: resetKey, limit: items.length }),
  }
}
