/** "Showing 10 of 2,045 activity entries". Empty when nothing is shown. */
export function showingText(shown: number, total: number | null, noun: string): string {
  if (shown === 0) return ''
  return total !== null ? `Showing ${shown} of ${total.toLocaleString('en-NG')} ${noun}` : `Showing ${shown} ${noun}`
}
