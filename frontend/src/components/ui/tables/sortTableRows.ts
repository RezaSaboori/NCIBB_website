import type { GlassTableColumn, GlassTableSort } from "./GlassTable"

const collator = new Intl.Collator("fa", { numeric: true, sensitivity: "base" })

export function sortTableRows<Row>(rows: Row[], columns: GlassTableColumn<Row>[], sort?: GlassTableSort) {
  const getValue = columns.find((column) => column.key === sort?.key)?.sortValue
  if (!getValue) return rows

  const direction = sort?.direction === "descending" ? -1 : 1
  return [...rows].sort((a, b) => {
    const first = getValue(a)
    const second = getValue(b)
    const order = typeof first === "number" && typeof second === "number"
      ? first - second
      : collator.compare(String(first), String(second))
    return order * direction
  })
}
