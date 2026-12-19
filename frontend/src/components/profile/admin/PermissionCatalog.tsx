import { TablePanelHeading } from "@/components/ui/tables/TablePanelHeading"
import { useId, useState } from "react"
import { SearchInput } from "@/components/ui/inputs"
import { GlassTable, type GlassTableColumn, type GlassTableSort } from "@/components/ui/tables/GlassTable"
import { sortTableRows } from "@/components/ui/tables/sortTableRows"
import type { RolePermission } from "@/types/account"
import { AccountStatus } from "../shared/AccountStatus"
import { scopeLabels, searchPermissions } from "./rolePermissionLabels"

const columns: GlassTableColumn<RolePermission>[] = [
  { key: "permission", label: "نام مجوز", width: "22%", sortValue: (permission) => permission.label, render: (permission) => (
    <strong>{permission.label}</strong>
  ) },
  { key: "code", label: "شناسه", width: "28%", sortValue: (permission) => permission.code, render: (permission) => <bdi dir="ltr" lang="en">{permission.code}</bdi> },
  { key: "scope", label: "دامنه", width: "14%", sortValue: (permission) => scopeLabels[permission.scope], render: (permission) => scopeLabels[permission.scope] },
  { key: "description", label: "شرح دسترسی", sortValue: (permission) => permission.description, render: (permission) => permission.description },
]

export function PermissionCatalog({ permissions, loading, error, retry }: {
  permissions?: RolePermission[]; loading: boolean; error?: string; retry: () => void
}) {
  const searchId = useId()
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<GlassTableSort>()
  const rows = sortTableRows(searchPermissions(permissions ?? [], search), columns, sort)
  return (
    <section className="account-workspace__section">
      <GlassTable label="مجوزها" variant="container_standard_6xl" minTableWidth="46rem"
        rows={rows} columns={columns} rowKey={(permission) => permission.code} sort={sort} onSort={setSort}
        controls={<>
          <TablePanelHeading>
            <h2>مجوزها</h2>
            <SearchInput className="ui-input-shell--persian"
              inputProps={{ id: searchId, type: "search", "aria-label": "جستجوی مجوزها" }}
              value={search} onChange={setSearch} placeholder="نام، شناسه یا شرح" />
            {permissions && <span className="account-workspace__muted" role="status">
              {rows.length.toLocaleString("fa-IR")} از {permissions.length.toLocaleString("fa-IR")} مجوز
            </span>}
          </TablePanelHeading>
          <AccountStatus loading={loading} error={error} retry={retry} />
        </>}
        empty={permissions && <p>مجوزی مطابق جستجو یافت نشد.</p>} />
    </section>
  )
}
