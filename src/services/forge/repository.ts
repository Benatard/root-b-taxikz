import { forgeHttp } from './client'
import { unwrapRow, unwrapRows } from './row'
import type { ForgeId } from './types'

const PAGE_SIZE = 200
const MAX_PAGES = 50

async function listAll(table: string, order?: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = []

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await forgeHttp.get<unknown>(`/${table}`, {
      params: {
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
        ...(order ? { order } : {}),
      },
    })
    const batch = unwrapRows(response.data)
    rows.push(...batch)

    if (batch.length < PAGE_SIZE) break
  }

  return rows
}

async function find<T extends object>(table: string, id: ForgeId): Promise<T> {
  const response = await forgeHttp.get<unknown>(`/${table}/${id}`)
  return unwrapRow<T>(response.data)
}

async function create<T extends object>(
  table: string,
  data: Record<string, unknown>,
): Promise<T> {
  const response = await forgeHttp.post<unknown>(`/${table}`, data)
  return unwrapRow<T>(response.data)
}

async function update<T extends object>(
  table: string,
  id: ForgeId,
  data: Record<string, unknown>,
): Promise<T> {
  const response = await forgeHttp.patch<unknown>(`/${table}/${id}`, data)
  return unwrapRow<T>(response.data)
}

async function remove(table: string, id: ForgeId): Promise<void> {
  await forgeHttp.delete(`/${table}/${id}`)
}

export const forgeRepository = {
  listAll,
  find,
  create,
  update,
  remove,
}
