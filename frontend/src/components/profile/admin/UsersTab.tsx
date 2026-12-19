import { TablePanelHeading } from "@/components/ui/tables/TablePanelHeading"
import { SearchInput, SelectInput } from "@/components/ui/inputs"
import { GlassButton } from "@/components/ui/GlassButton"
import { useCallback, useId, useState } from "react"
import { GlassTable, type GlassTableColumn } from "@/components/ui/tables/GlassTable"
import type { DirectoryUser } from "@/types/account"
import { accountApi } from "@/dataset_services/accountApi"
import { accountName, formatCoins } from "../shared/accountFormat"
import { AccountStatus } from "../shared/AccountStatus"
import { PageControls } from "../shared/PageControls"
import { useAccountQuery } from "../shared/useAccountQuery"
import { UserDetailDialog } from "./UserDetailDialog"

export function UsersTab({ viewerId, canEditAccess, initialStatus = "", onAccessChanged }: {
  viewerId: number; canEditAccess: boolean; initialStatus?: string; onAccessChanged: () => void
}) {
  const filterId = useId()
  const [search, setSearch] = useState("")
  const [role, setRole] = useState("")
  const [status, setStatus] = useState(initialStatus)
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<{ id: number; title: string; isOpen: boolean; visit: number }>()
  const users = useAccountQuery(useCallback(() => accountApi.users(page, search, role, status), [page, search, role, status]))
  const roles = useAccountQuery(accountApi.allRoles)
  const columns: GlassTableColumn<DirectoryUser>[] = [
    { key: "identity", label: "نام و ایمیل", render: (user) => <><strong>{accountName(user)}</strong><br /><bdi>{user.email}</bdi></> },
    { key: "roles", label: "نقش‌ها", width: "22%", render: (user) => user.roles.map((item) => item.label).join("، ") },
    { key: "groups", label: "گروه‌ها", width: "19%", render: (user) => user.groups.map((item) => item.name).join("، ") || "—" },
    { key: "status", label: "وضعیت", width: "11%", render: (user) => user.is_active ? "فعال" : "غیرفعال" },
    { key: "credit", label: "Beat Coin", width: "11%", render: (user) => formatCoins(user.balance) },
    { key: "action", label: "جزئیات", width: "13%", align: "center", action: true, render: (user) => (
      <GlassButton density="mini" aria-label={`جزئیات ${accountName(user)}`}
        onPress={() => setDetail((current) => ({ id: user.id, title: accountName(user), isOpen: true, visit: (current?.visit ?? 0) + 1 }))}>مشاهده</GlassButton>
    ) },
  ]
  return (
    <div className="account-workspace__stack">
      <GlassTable label="کاربران" minTableWidth="43rem" variant="container_standard_6xl" rows={users.data?.results ?? []} columns={columns} rowKey={(user) => user.id}
        controls={<>
          <TablePanelHeading>
            <h1>کاربران</h1>
            <SearchInput className="ui-input-shell--persian" inputProps={{ id: `${filterId}-search`, type: "search", "aria-label": "جستجوی کاربران" }}
              value={search} onChange={(value) => { setSearch(value); setPage(1) }} placeholder="نام، ایمیل یا نام کاربری" />
          </TablePanelHeading>
          <div className="account-workspace__form account-workspace__fields">
            <label htmlFor={`${filterId}-role`}>نقش<SelectInput id={`${filterId}-role`} value={role} onChange={(value) => { setRole(value); setPage(1) }} options={[
              { value: "", label: "همه نقش‌ها" },
              ...(roles.data ?? []).filter((item) => item.scope === "platform").map((item) => ({ value: item.code, label: item.label })),
            ]} /></label>
            <label htmlFor={`${filterId}-status`}>وضعیت<SelectInput id={`${filterId}-status`} value={status} onChange={(value) => { setStatus(value); setPage(1) }} options={[
              { value: "", label: "همه حساب‌ها" }, { value: "true", label: "فعال" }, { value: "false", label: "غیرفعال" },
            ]} /></label>
          </div>
          <AccountStatus loading={users.loading} error={users.error} retry={users.refresh} />
        </>}
        footer={<PageControls data={users.data} page={page} onPage={setPage} />}
        empty={users.data && <p>کاربری یافت نشد.</p>}
      />
      {detail && <UserDetailDialog key={detail.visit} id={detail.id} initialTitle={detail.title} roles={roles} canEditAccess={canEditAccess} viewerId={viewerId} isOpen={detail.isOpen}
        onClose={() => setDetail((current) => current && { ...current, isOpen: false })}
        onUpdated={() => {
          void users.refresh()
          if (viewerId === detail.id) onAccessChanged()
        }} />}
    </div>
  )
}
