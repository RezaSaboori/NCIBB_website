import { useLayoutEffect, useRef, type CSSProperties, type Key, type ReactNode } from "react"
import type { ContainerVariant } from "../containerVariant"
import { HorizontalScrollViewport } from "./HorizontalScrollViewport"
import { ScrollEdgeItem } from "./ScrollEdgeItem"
import "./GlassTable.css"

export interface GlassTableColumn<Row> {
  key: string
  label: string
  width?: CSSProperties["width"]
  align?: "start" | "center" | "end"
  action?: boolean
  sortValue?: (row: Row) => string | number
  render: (row: Row) => ReactNode
}

export interface GlassTableSort {
  key: string
  direction: "ascending" | "descending"
}

interface GlassTableProps<Row> {
  label: string
  variant?: ContainerVariant
  minTableWidth?: string
  columns: GlassTableColumn<Row>[]
  rows: Row[]
  rowKey: (row: Row) => Key
  controls?: ReactNode
  footer?: ReactNode
  empty?: ReactNode
  sort?: GlassTableSort
  onSort?: (sort: GlassTableSort) => void
}

export function GlassTable<Row>({
  label, variant = "container_standard_6xl", minTableWidth, columns, rows, rowKey, controls, footer, empty,
  sort, onSort,
}: GlassTableProps<Row>) {
  const viewport = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLTableSectionElement>(null)
  const headerSurface = useRef<HTMLDivElement>(null)
  const showTable = rows.length > 0 || !!onSort
  const firstColumnKey = columns[0]?.key

  useLayoutEffect(() => {
    const element = header.current
    const surface = headerSurface.current
    if (!element || !surface) return
    const firstCell = element.rows.item(0)?.cells.item(0)
    if (!firstCell) return
    const measure = () => {
      const rowTop = element.getBoundingClientRect().top
      const cellBounds = firstCell.getBoundingClientRect()
      // WebKit can include the surrounding table spacing in the sticky thead bounds.
      surface.style.setProperty("--audit-header-height", `${cellBounds.height}px`)
      element.style.setProperty("--audit-header-cell-offset", `${cellBounds.top - rowTop}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(firstCell)
    return () => observer.disconnect()
  }, [showTable, firstColumnKey])

  return (
    <section className={`glass container ${variant} audit-panel`}>
      {controls && <header className="container__header audit-panel__header">{controls}</header>}
      <HorizontalScrollViewport viewport={viewport} edgeSurface={headerSurface} label={label}
        hasContent={showTable} className="audit-panel__body container-scroll-viewport scrollbar-inline-start">
        {showTable && (
          <div className="audit-panel__scroll-content"
            style={minTableWidth ? { inlineSize: `max(100%, ${minTableWidth})` } : undefined}>
            <div ref={headerSurface} className="audit-table__header-surface glass-transparent glass--navigation-blur" aria-hidden="true" />
            <table className="audit-table" data-layout={minTableWidth ? "fixed" : undefined} aria-label={label}>
              <colgroup>{columns.map((column) => <col key={column.key} style={{ width: column.width }} />)}</colgroup>
              <thead ref={header}>
                <tr>{columns.map((column) => {
                  const direction = sort?.key === column.key ? sort.direction : undefined
                  const nextDirection = direction === "ascending" ? "descending" : "ascending"
                  const sortable = onSort && column.sortValue
                  return (
                    <th key={column.key} scope="col" data-align={column.align} aria-sort={direction} data-sortable={sortable ? true : undefined}>
                      <ScrollEdgeItem>
                        {sortable ? (
                          <button className="audit-table__sort" type="button" onClick={() => {
                            viewport.current?.scrollTo({ top: 0 })
                            onSort({ key: column.key, direction: nextDirection })
                          }}>
                            <span className="audit-table__heading-label">{column.label}</span>
                            {direction && <span className="audit-table__sort-arrow" aria-hidden="true">{direction === "ascending" ? "↑" : "↓"}</span>}
                          </button>
                        ) : <span className="audit-table__heading-label">{column.label}</span>}
                      </ScrollEdgeItem>
                    </th>
                  )
                })}</tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={rowKey(row)} className="audit-table__row" data-scroll-tail-item>
                    {columns.map((column, index) => (
                      <td key={column.key} data-align={column.align} data-action={column.action || undefined}>
                        {index === 0 && <span className="audit-table__row-paint" aria-hidden="true"><span className="audit-table__row-surface" /></span>}
                        {column.action ? <ScrollEdgeItem className="audit-table__action" keepWhole>{column.render(row)}</ScrollEdgeItem>
                          : <ScrollEdgeItem className="audit-table__cell-content">{column.render(row)}</ScrollEdgeItem>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!rows.length && empty}
      </HorizontalScrollViewport>
      {footer && <footer className="container__footer audit-panel__footer">{footer}</footer>}
    </section>
  )
}
