import {
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type Row,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { memo, useMemo, type MouseEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import styles from './DataTable.module.css'
import { compare, matches } from './search'

export type Column<T> = {
  id: string
  header: string
  /** What the column sorts by */
  value: (row: T) => string | number
  /** What it shows, if not the value */
  cell?: (row: T) => ReactNode
  /** What search looks through, if not the value */
  text?: (row: T) => string
  numeric?: boolean
}

type Props<T> = {
  /** "deal" and "deals", for the count and messages */
  noun: [string, string]
  rows: T[] | undefined
  failed: boolean
  columns: Column<T>[]
  defaultSort: string
  /** A filter beyond the search box */
  where?: (row: T) => boolean
  filters?: ReactNode
  rowName: (row: T) => string
  rowLink: (row: T) => string
  rowClass?: (row: T) => string | undefined
  onAdd: () => void
  onEdit: (row: T) => void
  onDelete: (row: T) => void
}

type RowProps<T> = {
  row: T
  columns: Column<T>[]
  name: string
  link: string
  className?: string
  navigate: (to: string) => void
  onEdit: (row: T) => void
  onDelete: (row: T) => void
}

function Cells<T>({ row, columns, name, link, className, navigate, onEdit, onDelete }: RowProps<T>) {
  const open = (event: MouseEvent) => {
    if (!(event.target as HTMLElement).closest('a, button')) navigate(link)
  }
  return (
    <tr className={className} onClick={open}>
      {columns.map((column) => (
        <td key={column.id} className={column.numeric ? `${styles.numeric} num` : undefined}>
          {column.cell ? column.cell(row) : column.value(row)}
        </td>
      ))}
      <td className={styles.actions}>
        <button type="button" className="icon-button" aria-label={`Edit ${name}`} onClick={() => onEdit(row)}>
          <Pencil size={16} />
        </button>
        <button
          type="button"
          className="icon-button delete"
          aria-label={`Delete ${name}`}
          onClick={() => onDelete(row)}
        >
          <Trash2 size={16} />
        </button>
      </td>
    </tr>
  )
}

/** A row is drawn again only when it changes, so typing a search stays quick with 500 of them */
const TableRow = memo(Cells) as typeof Cells

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() })
const NONE: never[] = []

/**
 * Search, sort, add, edit and delete, shared by every list. The search, sort and any filters
 * are kept in the address, so Back returns to the same view.
 */
export function DataTable<T extends { id: number }>(props: Props<T>) {
  const { noun, rows, failed, columns, defaultSort, where, filters, rowName, rowLink, rowClass } = props
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const query = params.get('q') ?? ''
  const sorting: SortingState = [{ id: params.get('sort') ?? defaultSort, desc: params.get('dir') === 'desc' }]

  const setParam = (values: Record<string, string>) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(values)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  const visible = useMemo(
    () =>
      rows
        ?.filter((row) => !where || where(row))
        .filter((row) =>
          matches(
            columns.map((column) => column.text?.(row) ?? String(column.value(row))),
            query,
          ),
        ),
    [rows, where, columns, query],
  )

  const definitions = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => column.value(row),
        sortFn: (a: Row<typeof features, T>, b: Row<typeof features, T>) =>
          compare(column.value(a.original), column.value(b.original)),
        sortDescFirst: false,
      })),
    [columns],
  )

  const table = useTable({
    features,
    columns: definitions,
    data: visible ?? NONE,
    state: { sorting },
    enableSortingRemoval: false,
    onSortingChange: (update) => {
      const [next] = typeof update === 'function' ? update(sorting) : update
      setParam({ sort: next.id, dir: next.desc ? 'desc' : '' })
    },
  })

  const [one, many] = noun
  let message = ''
  if (failed) message = `Couldn't load ${many}. Check your connection, then reload.`
  else if (!rows) message = 'Loading…'
  else if (rows.length === 0) message = `No ${many} yet. Add your first ${one}.`
  else if (visible?.length === 0) message = `No ${many} match your search.`

  return (
    <section className={`panel ${styles.panel}`}>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={16} aria-hidden />
          <input
            type="search"
            aria-label={`Search ${many}`}
            placeholder={`Search ${many}`}
            value={query}
            onChange={(event) => setParam({ q: event.target.value })}
          />
        </label>
        {filters}
        {visible && (
          <p className="muted">
            {visible.length === rows!.length
              ? `${rows!.length} ${rows!.length === 1 ? one : many}`
              : `${visible.length} of ${rows!.length} ${many}`}
          </p>
        )}
        <button type="button" className={`button ${styles.add}`} onClick={props.onAdd}>
          <Plus size={16} aria-hidden />
          Add {one}
        </button>
      </div>

      <table className={styles.table}>
        <thead>
          <tr>
            {table.getHeaderGroups()[0].headers.map((header, index) => {
              const sorted = header.column.getIsSorted()
              const column = columns[index]
              return (
                <th
                  key={header.id}
                  className={column.numeric ? styles.numeric : undefined}
                  aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                >
                  <button type="button" onClick={header.column.getToggleSortingHandler()}>
                    {column.header}
                    {sorted === 'asc' && <ArrowUp size={14} aria-hidden />}
                    {sorted === 'desc' && <ArrowDown size={14} aria-hidden />}
                  </button>
                </th>
              )
            })}
            <th className={styles.actions}>
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map(({ original: row }) => (
            <TableRow
              key={row.id}
              row={row}
              columns={columns}
              name={rowName(row)}
              link={rowLink(row)}
              className={rowClass?.(row)}
              navigate={navigate}
              onEdit={props.onEdit}
              onDelete={props.onDelete}
            />
          ))}
        </tbody>
      </table>
      {message && (
        <p className={styles.message} role={failed ? 'alert' : undefined}>
          {message}
        </p>
      )}
    </section>
  )
}

export const tableStyles = styles
