/**
 * The backend stores every amount in kobo (integer). Convert only at the
 * edges: format kobo for display, parse user input into kobo.
 */

const nairaFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 85000000 -> "₦850,000.00" */
export function formatNaira(kobo: number): string {
  return nairaFormatter.format(kobo / 100)
}

/**
 * "850,000.50" -> 85000050. Uses string maths, not floating point.
 * Returns null when the input is not a valid non-negative amount.
 */
export function nairaToKobo(input: string): number | null {
  const cleaned = input.replace(/[₦,\s]/g, '')
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned)
  if (!match) return null
  const naira = Number(match[1])
  const kobo = Number((match[2] ?? '').padEnd(2, '0'))
  return naira * 100 + kobo
}
