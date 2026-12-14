import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

export interface Column<Row> {
  key: string
  header: string
  render: (row: Row) => ReactNode
  align?: 'left' | 'right'
  /** Hide the header text visually, e.g. for an actions column. */
  hideHeader?: boolean
}

interface DataTableProps<Row> {
  /** Describes the table for screen readers, e.g. "Recent transactions". */
  caption: string
  columns: Column<Row>[]
  rows: Row[]
  getRowKey: (row: Row) => string
  /**
   * How each row looks on small screens, where the table becomes a list.
   * Defaults to label/value pairs from the columns.
   */
  renderMobileRow?: (row: Row) => ReactNode
}

/**
 * Table on medium screens and up; a stacked list on mobile (PRD: desktop
 * tables adapt to compact mobile lists). Render loading and empty states
 * around it with LoadingState and EmptyState.
 */
export function DataTable<Row>({ caption, columns, rows, getRowKey, renderMobileRow }: DataTableProps<Row>) {
  return (
    <div>
      <div className="relative hidden overflow-x-auto rounded-2xl border border-border bg-surface md:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-border text-xs text-muted">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn('px-4 py-3 font-normal', column.align === 'right' && 'text-right')}
                >
                  {column.hideHeader ? <span className="sr-only">{column.header}</span> : column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {rows.map((row) => (
              <tr key={getRowKey(row)} className="hover:bg-canvas">
                {columns.map((column) => (
                  <td key={column.key} className={cn('px-4 py-3.5 text-ink', column.align === 'right' && 'text-right')}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label={caption} className="divide-y divide-border rounded-2xl border border-border bg-surface md:hidden">
        {rows.map((row) => (
          <li key={getRowKey(row)} className="p-4">
            {renderMobileRow ? (
              renderMobileRow(row)
            ) : (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                {columns.map((column) => (
                  <div key={column.key} className="contents">
                    <dt className="text-muted">{column.header}</dt>
                    <dd className="text-right text-ink">{column.render(row)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
