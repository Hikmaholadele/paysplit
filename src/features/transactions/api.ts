import { apiClient } from '../../api/client'
import type { ApiError } from '../../types/api'
import { isObject } from '../../utils/json'
import type { Page } from '../../utils/pagination'
import { lagosTodayIso, toQuery } from './filters'
import { parseTransactionDetail, parseTransactionPage } from './normalise'
import type { Transaction, TransactionDetail, TxFilters } from './types'

export const TX_PAGE_SIZE = 20
/** Swagger: the export returns up to 5,000 rows. */
export const EXPORT_ROW_LIMIT = 5000

export interface CsvFile {
  blob: Blob
  filename: string
}

/** Errors on a blob request arrive as a Blob body; read it so the code and message survive. */
async function readBlobError(error: ApiError): Promise<ApiError> {
  if (!(error.details instanceof Blob)) return error
  try {
    const body: unknown = JSON.parse(await error.details.text())
    if (!isObject(body)) return error
    const message = typeof body.message === 'string' ? body.message : Array.isArray(body.message) && typeof body.message[0] === 'string' ? body.message[0] : error.message
    return { ...error, code: typeof body.code === 'string' ? body.code : error.code, message, details: body }
  } catch {
    return error
  }
}

function filenameFrom(disposition: unknown): string | null {
  if (typeof disposition !== 'string') return null
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (star) return decodeURIComponent(star[1].trim())
  const plain = /filename="?([^";]+)"?/i.exec(disposition)
  return plain ? plain[1].trim() : null
}

/** "paysplit-transactions-2026-11-01-to-2026-11-30.csv" or "paysplit-transactions-<today>.csv". */
export function exportFilename(filters: TxFilters): string {
  if (filters.from || filters.to) return `paysplit-transactions-${filters.from || 'start'}-to-${filters.to || lagosTodayIso()}.csv`
  return `paysplit-transactions-${lagosTodayIso()}.csv`
}

export const transactionsApi = {
  /** GET /transactions with the documented filters. */
  async list(filters: TxFilters, page: number, limit: number = TX_PAGE_SIZE): Promise<Page<Transaction>> {
    const { data } = await apiClient.get<unknown>('/transactions', { params: { page, limit, ...toQuery(filters) } })
    return parseTransactionPage(data, page, limit)
  },

  /** GET /transactions/{id}: transaction details / receipt. */
  async get(id: string): Promise<TransactionDetail> {
    const { data } = await apiClient.get<unknown>(`/transactions/${encodeURIComponent(id)}`)
    const detail = parseTransactionDetail(data)
    if (!detail) throw { status: 0, message: 'This transaction could not be read. Please try again.' } satisfies ApiError
    return detail
  },

  /**
   * GET /transactions/export: CSV statement with the same filters (no page or
   * limit), up to 5,000 rows. The body is downloaded exactly as returned.
   */
  async exportCsv(filters: TxFilters): Promise<CsvFile> {
    try {
      const response = await apiClient.get<Blob>('/transactions/export', {
        params: toQuery(filters),
        responseType: 'blob',
        headers: { Accept: 'text/csv, application/octet-stream;q=0.9, */*;q=0.5' },
        timeout: 120_000,
      })
      const blob = response.data
      if (/json/i.test(blob.type)) {
        // A JSON body is not a CSV statement; never save it as one.
        throw { status: response.status, message: 'The export did not return a CSV file. Please try again.' } satisfies ApiError
      }
      const csv = blob.type ? blob : new Blob([blob], { type: 'text/csv' })
      return { blob: csv, filename: filenameFrom(response.headers['content-disposition']) ?? exportFilename(filters) }
    } catch (error) {
      throw await readBlobError(error as ApiError)
    }
  },
}

/** Saves a blob through a temporary object URL. */
export function saveFile({ blob, filename }: CsvFile): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
