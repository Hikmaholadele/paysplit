/**
 * Small readers for API responses whose shape is not documented.
 * They never invent values: a missing or mistyped field reads as null.
 */

export type Json = Record<string, unknown>

export function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Value at a dot path, e.g. "splitAllocation.amount". */
export function at(source: unknown, path: string): unknown {
  let current: unknown = source
  for (const part of path.split('.')) {
    if (!isObject(current)) return undefined
    current = current[part]
  }
  return current
}

export function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** A finite number, or a numeric string such as "85000000". */
export function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) return Number(value)
  return null
}

/** First string found at any of the paths. */
export function pickString(source: unknown, paths: string[]): string | null {
  for (const path of paths) {
    const value = asString(at(source, path))
    if (value) return value
  }
  return null
}

/** First number found at any of the paths. Objects like { amount } are not unwrapped. */
export function pickNumber(source: unknown, paths: string[]): number | null {
  for (const path of paths) {
    const value = asNumber(at(source, path))
    if (value !== null) return value
  }
  return null
}

/** First array found at any of the paths ("" means the value itself). */
export function pickArray(source: unknown, paths: string[]): unknown[] | null {
  for (const path of paths) {
    const value = path === '' ? source : at(source, path)
    if (Array.isArray(value)) return value
  }
  return null
}

/** Unwraps a { data: ... } envelope if present. */
export function unwrapData(value: unknown): unknown {
  return isObject(value) && 'data' in value && value.data !== undefined && value.data !== null ? value.data : value
}
