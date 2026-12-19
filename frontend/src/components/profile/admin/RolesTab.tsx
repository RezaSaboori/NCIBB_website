import { TablePanelHeading } from "@/components/ui/tables/TablePanelHeading"
import { useCallback, useId, useState } from "react"
import { GlassTable, type GlassTableColumn, type GlassTableSort } from "@/components/ui/tables/GlassTable"
import { SearchInput } from "@/components/ui/inputs"
import { GlassButton } from "@/components/ui/GlassButton"
import { accountApi } from "@/dataset_services/accountApi"
import type { Role } from "@/types/account"
import { AccountStatus } from "../shared/AccountStatus"
import { PageControls } from "../shared/PageControls"
import { useAccountQuery } from "../shared/useAccountQuery"
import { PermissionCatalog } from "./PermissionCatalog"
import { RoleEditor } from "./RoleEditor"
import { scopeLabels } from "./rolePermissionLabels"
import "./rolesTab.css"

export function RolesTab({ onAccessChanged }: { onAccessChanged: () => void }) {
  const searchId = useId()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<GlassTableSort>()
  const [saved, setSaved] = useState(false)
  const [editing, setEditing] = useState<{ role: Role | null; isOpen: boolean; visit: number }>()
  const ordering = sort && `${sort.direction === "descending" ? "-" : ""}${sort.key}`
  const roles = useAccountQuery(useCallback(() => accountApi.roles(page, search, ordering), [page, search, ordering]))
  const catalog = useAccountQuery(accountApi.roleCatalog)

  const closeEditor = (visit: number) => {
    setEditing((current) => current?.visit === visit ? { ...current, isOpen: false } : current)
  }

  const openEditor = (role: Role | null) => {
    setSaved(false)
    setEditing((current) => ({ role, isOpen: true, visit: (current?.visit ?? 0) + 1 }))
  }

  const columns: GlassTableColumn<Role>[] = [
    { key: "label", label: "نام نقش", sortValue: (role) => role.label, render: (role) => <strong>{role.label}</strong> },
    { key: "code", label: "شناسه", width: "23%", sortValue: (role) => role.code, render: (role) => <bdi dir="ltr" lang="en">{role.code}</bdi> },
    { key: "scope", label: "دامنه", width: "23%", sortValue: (role) => role.scope, render: (role) => (
      scopeLabels[role.scope]
    ) },
    { key: "permission_count", label: "مجوزها", width: "16%", align: "center", sortValue: (role) => role.capabilities.length,
      render: (role) => role.capabilities.length.toLocaleString("fa-IR") },
    { key: "action", label: "عملیات", width: "16%", align: "center", action: true, render: (role) => (
      <GlassButton density="mini" isDisabled={!catalog.data} onPress={() => openEditor(role)}
        aria-label={`ویرایش نقش ${role.label}، ${scopeLabels[role.scope]}`}>ویرایش</GlassButton>
    ) },
  ]

  return (
    <section className="account-workspace__stack">
      <h1>نقش‌ها و مجوزها</h1>
      <section className="account-workspace__section">
        <GlassTable label="نقش‌ها" variant="container_standard_6xl" minTableWidth="31rem"
          rows={roles.data?.results ?? []} columns={columns} rowKey={(role) => role.id}
          sort={sort} onSort={(next) => { setSort(next); setPage(1) }}
          controls={<>
            <TablePanelHeading>
              <h2>نقش‌ها</h2>
              <SearchInput className="ui-input-shell--persian"
                inputProps={{ id: searchId, type: "search", "aria-label": "جستجوی نقش‌ها" }}
                value={search} onChange={(value) => { setSearch(value); setPage(1) }} placeholder="نام یا شناسه نقش" />
              <GlassButton emphasis="primary" color="primary" isDisabled={!catalog.data} onPress={() => openEditor(null)}>نقش جدید</GlassButton>
            </TablePanelHeading>
            <p className="account-workspace__muted">مجوزهای هر کاربر از نقش‌های اختصاص‌داده‌شده به او تعیین می‌شوند.</p>
            <AccountStatus loading={roles.loading} error={roles.error} retry={roles.refresh} />
            {saved && <p role="status">تغییرات نقش ذخیره شد.</p>}
          </>}
          footer={<PageControls data={roles.data} page={page} onPage={setPage} />}
          empty={roles.data && <p>نقشی یافت نشد.</p>} />
      </section>
      <PermissionCatalog permissions={catalog.data} loading={catalog.loading} error={catalog.error} retry={catalog.refresh} />
      {editing && catalog.data && (
        <RoleEditor key={editing.visit} role={editing.role} catalog={catalog.data} isOpen={editing.isOpen}
          onClose={() => closeEditor(editing.visit)}
          onSaved={() => { setSaved(true); void roles.refresh(); onAccessChanged() }} />
      )}
    </section>
  )
}
