export type ForgeId = string | number
export type ForgeRow = Record<string, unknown>
export type ForgeListFilter = string | number | boolean

export type ForgeListParams = {
  limit?: number
  offset?: number
  order?: string
  filters?: Record<string, ForgeListFilter | null | undefined>
}

export type ForgeListResult<T> = {
  rows: T[]
  total?: number
}

export type ForgeCredentials = {
  email: string
  password: string
  [key: string]: unknown
}

export type ForgeSession<TUser = ForgeRow> = {
  token: string
  user?: TUser
}
