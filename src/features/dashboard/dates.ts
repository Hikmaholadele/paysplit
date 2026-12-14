import type { CashFlowRange } from './types'

/** The backend works in Lagos time (WAT, UTC+1). */
export const LAGOS_TZ = 'Africa/Lagos'

/** Today's calendar date in Lagos as { year, month (1-12), day }. */
export function lagosToday(now: Date = new Date()): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: LAGOS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { year: get('year'), month: get('month'), day: get('day') }
}

const pad = (n: number) => String(n).padStart(2, '0')

export function isoDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Adds days to a YYYY-MM-DD date (calendar maths, no time zone). */
function addDays(year: number, month: number, day: number, delta: number): string {
  const d = new Date(Date.UTC(year, month - 1, day + delta))
  return isoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

/**
 * Query for a cash-flow range. "9m" sends nothing and uses the API default
 * (monthly buckets, last 9 months). "6m" asks for the first day of the
 * month 5 months back. "30d" asks for daily buckets (the API returns daily
 * buckets for ranges up to 62 days).
 */
export function cashFlowQuery(range: CashFlowRange, now: Date = new Date()): { from?: string; to?: string } {
  const today = lagosToday(now)
  const to = isoDate(today.year, today.month, today.day)
  if (range === '9m') return {}
  if (range === '30d') return { from: addDays(today.year, today.month, today.day, -29), to }
  const start = new Date(Date.UTC(today.year, today.month - 1 - 5, 1))
  return { from: isoDate(start.getUTCFullYear(), start.getUTCMonth() + 1, 1), to }
}

/**
 * Next expected payday from the saved day of month, in Lagos time.
 * A day past the end of a short month falls on its last day (as the API
 * documents for paydayDay). If today is payday, today is returned.
 */
export function nextPayday(paydayDay: number, now: Date = new Date()): string {
  const today = lagosToday(now)
  const thisMonthDay = Math.min(paydayDay, daysInMonth(today.year, today.month))
  if (today.day <= thisMonthDay) return isoDate(today.year, today.month, thisMonthDay)
  const nextMonth = today.month === 12 ? 1 : today.month + 1
  const nextYear = today.month === 12 ? today.year + 1 : today.year
  return isoDate(nextYear, nextMonth, Math.min(paydayDay, daysInMonth(nextYear, nextMonth)))
}

/** Days from today (Lagos) to a YYYY-MM-DD date. */
export function daysUntil(date: string, now: Date = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!match) return null
  const today = lagosToday(now)
  const target = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Math.round((target - Date.UTC(today.year, today.month - 1, today.day)) / 86_400_000)
}

const dateFormatter = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: LAGOS_TZ })
const dateTimeFormatter = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: LAGOS_TZ })
const longDateFormatter = new Intl.DateTimeFormat('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: LAGOS_TZ })

/** "12 Dec 2026". Date-only strings are read as calendar dates, not shifted. */
export function formatDate(value: string): string {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (dateOnly) {
    // Noon UTC keeps the same calendar day in Lagos.
    return dateFormatter.format(new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 12)))
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date)
}

export function formatDateTime(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value)
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date)
}

export function formatLongToday(now: Date = new Date()): string {
  return longDateFormatter.format(now)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-12" -> "Dec 2026"; "2026-12-05" -> "5 Dec". Anything else is shown as given. */
export function formatPeriodLabel(period: string): string {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(period)
  if (day) return `${Number(day[3])} ${MONTHS[Number(day[2]) - 1]}`
  const month = /^(\d{4})-(\d{2})$/.exec(period)
  if (month) return `${MONTHS[Number(month[2]) - 1]} ${month[1]}`
  return period
}

/** Lagos hour of day, for the greeting. */
export function lagosHour(now: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: LAGOS_TZ }).format(now))
}

const ordinal = (n: number) => {
  const rem100 = n % 100
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`
}

/** Today in Lagos as in the designs: { weekday: "Saturday", date: "December 25th, 2025" }. */
export function greetingDate(now: Date = new Date()): { weekday: string; date: string } {
  const parts = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: LAGOS_TZ }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return { weekday: get('weekday'), date: `${get('month')} ${ordinal(Number(get('day')))}, ${get('year')}` }
}

const tableDateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: LAGOS_TZ })
const tableTimeFormatter = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: LAGOS_TZ })

/** Table date as in the Web Design: "Nov 21, 2025 | 12:00PM" (Lagos time). */
export function formatTableDateTime(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${tableDateFormatter.format(date)} | ${tableTimeFormatter.format(date).replace(/\s/g, '')}`
}
