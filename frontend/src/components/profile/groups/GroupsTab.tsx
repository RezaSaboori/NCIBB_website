import { TablePanelHeading } from "@/components/ui/tables/TablePanelHeading"
import { GlassCard } from "@/components/ui/GlassCard"
import { GlassTable, type GlassTableColumn } from "@/components/ui/tables/GlassTable"
import { SearchInput } from "@/components/ui/inputs"
import { GlassButton } from "@/components/ui/GlassButton"
import { useCallback, useId, useState } from "react"
import { accountApi } from "@/dataset_services/accountApi"
import type { AccountGroup, Group } from "@/types/account"
import { AccountStatus } from "../shared/AccountStatus"
import { PageControls } from "../shared/PageControls"
import { useAccountQuery } from "../shared/useAccountQuery"
import { GroupDetails } from "./GroupDetails"
import { GroupForm } from "./GroupForm"

export function GroupsTab({ admin, canAdjustWallet, memberships }: { admin: boolean; canAdjustWallet: boolean; memberships: AccountGroup[] }) {
  const searchId = useId()
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Group>()
  const [editing, setEditing] = useState<Group | null>()
  const canListAll = admin || canAdjustWallet
  const results = useAccountQuery(useCallback(() => canListAll ? accountApi.groups(page, search) : null, [canListAll, page, search]))
  const groups = canListAll ? results.data?.results : memberships.filter((membership) => membership.can_manage_wallet)
    .map(({ id, name, parent_id }) => ({ id, name, parent: parent_id }))
  const columns: GlassTableColumn<Group>[] = [
    { key: "name", label: "نام گروه", align: "start", render: (group) => <strong>{group.name}</strong> },
    { key: "parent", label: "گروه بالادست", width: "34%", align: "start", render: (group) => (
      group.parent ? groups?.find((parent) => parent.id === group.parent)?.name ?? `گروه ${group.parent}` : "—"
    ) },
    { key: "actions", label: "مدیریت", width: "32%", align: "center", action: true, render: (group) => (
      <>
        <GlassButton density="mini" onPress={() => setSelected(group)}>مدیریت</GlassButton>
        {admin && <GlassButton density="mini" onPress={() => setEditing(group)}>ویرایش</GlassButton>}
      </>
    ) },
  ]
  return (
    <div className="account-workspace__stack">
      <section className="account-workspace__stack">
        <GlassTable label="گروه‌ها" variant="container_standard_6xl" minTableWidth="31rem" rows={groups ?? []} columns={columns} rowKey={(group) => group.id}
          controls={<>
            <TablePanelHeading>
              <h1>{canListAll ? "گروه‌ها" : "مدیریت گروه من"}</h1>
              {canListAll && <SearchInput className="ui-input-shell--persian"
                inputProps={{ id: searchId, type: "search", "aria-label": "جستجوی گروه" }} value={search}
                onChange={(value) => { setSearch(value); setPage(1) }} placeholder="نام گروه" />}
              {admin && <GlassButton emphasis="primary" color="primary" onPress={() => setEditing(null)}>گروه جدید</GlassButton>}
            </TablePanelHeading>
            <AccountStatus loading={results.loading} error={results.error} retry={results.refresh} />
            {editing !== undefined && <GlassCard variant="container_compact_6xl">
              <GroupForm key={editing?.id ?? "new"} group={editing} close={() => setEditing(undefined)}
                onSaved={() => { setSelected(undefined); void results.refresh() }} />
            </GlassCard>}
          </>}
          footer={<PageControls data={results.data} page={page} onPage={setPage} />}
          empty={groups && <p>گروهی در دسترس نیست.</p>} />
      </section>
      {selected && <GroupDetails key={selected.id} group={selected} admin={admin} canAdjustWallet={canAdjustWallet}
        canManageMembers={admin || memberships.some((member) => member.id === selected.id && member.can_manage_wallet)} />}
    </div>
  )
}
