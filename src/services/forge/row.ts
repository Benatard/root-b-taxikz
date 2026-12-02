export function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function flattenRow(record: Record<string, unknown>): Record<string, unknown> {
  const data = asRecord(record.data) ?? record
  const forgeId = text(record.id)
  const businessId = text(data.business_id) || text(data.id)

  return {
    ...record,
    ...data,
    ...(forgeId ? { __forgeId: forgeId } : {}),
    ...(businessId ? { id: businessId } : forgeId ? { id: forgeId } : {}),
  }
}

export function unwrapRow<T>(payload: unknown): T {
  const record = asRecord(payload)
  if (!record) return payload as T

  const nested = asRecord(record.data)
  const row = asRecord(nested?.row) ?? asRecord(nested?.item) ?? nested ?? record
  return flattenRow(row) as T
}

export function unwrapRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.map((item) => {
      const record = asRecord(item)
      return record ? flattenRow(record) : {}
    })
  }

  const record = asRecord(payload)
  if (!record) return []

  for (const key of ['data', 'rows', 'items', 'results']) {
    const candidate = record[key]
    if (Array.isArray(candidate)) {
      return candidate.map((item) => {
        const row = asRecord(item)
        return row ? flattenRow(row) : {}
      })
    }

    const nested = asRecord(candidate)
    if (nested) {
      for (const nestedKey of ['rows', 'items', 'results', 'data']) {
        const nestedCandidate = nested[nestedKey]
        if (Array.isArray(nestedCandidate)) {
          return nestedCandidate.map((item) => {
            const row = asRecord(item)
            return row ? flattenRow(row) : {}
          })
        }
      }
    }
  }

  return []
}
