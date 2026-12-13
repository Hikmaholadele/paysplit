import { formatNaira } from '../../utils/money'

/** Formats kobo as naira, or returns null so the UI shows "Not available". */
export function naira(kobo: number | null | undefined): string | null {
  return kobo === null || kobo === undefined ? null : formatNaira(kobo)
}

/** "9012345678" -> "•••• 5678". */
export function maskAccountNumber(value: string): string {
  return value.length > 4 ? `•••• ${value.slice(-4)}` : value
}

/** "drivers_license" -> "Drivers license"; "salary" -> "Salary". */
export function humanise(value: string): string {
  const words = value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
