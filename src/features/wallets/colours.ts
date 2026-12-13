import type { AccentOption } from './types'

/**
 * Swatches for the documented accent colour names. The API sends names
 * (green, orange, ...); these hex values are the app's rendering of them,
 * chosen to pass 3:1 against white for the icon tiles.
 */
const SWATCHES: Record<string, string> = {
  green: '#2f7a40',
  orange: '#b85c00',
  purple: '#6d3fc0',
  blue: '#0773bb',
  red: '#b2412f',
  yellow: '#8a6d00',
  teal: '#0f766e',
  pink: '#b4316f',
}

export function swatch(value: string | null | undefined, hexFromApi?: string | null): string {
  if (hexFromApi && /^#[0-9a-f]{3,8}$/i.test(hexFromApi)) return hexFromApi
  if (value && /^#[0-9a-f]{3,8}$/i.test(value)) return value
  return (value && SWATCHES[value.toLowerCase()]) || '#475467'
}

export function colourLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function fallbackAccentOptions(values: readonly string[]): AccentOption[] {
  return values.map((value) => ({ value, label: colourLabel(value), hex: swatch(value) }))
}
