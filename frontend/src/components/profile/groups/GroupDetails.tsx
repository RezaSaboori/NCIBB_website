import { TablePanelHeading } from "@/components/ui/tables/TablePanelHeading"
import { GlassCard } from "@/components/ui/GlassCard"
import { GlassTable, type GlassTableColumn } from "@/components/ui/tables/GlassTable"
import { GlassTabs } from "@/components/ui/GlassTabs"
import { SearchInput } from "@/components/ui/inputs"
import { GlassButton } from "@/components/ui/GlassButton"
import { useCallback, useId, useState } from "react"
import { Tab } from "@heroui/react"
import { accountApi, accountError } from "@/dataset_services/accountApi"
import type { Group, GroupMember } from "@/types/account"
import { AccountStatus } from "../shared/AccountStatus"
import { PageControls } from "../shared/PageControls"
import { formatCoins } from "../shared/accountFormat"
import { useAccountQuery } from "../shared/useAccountQuery"
import { AdjustmentForm } from "../wallet/AdjustmentForm"
import { CreditLedger } from "../wallet/CreditLedger"
import { GroupMemberForm } from "./GroupMemberForm"
import { GroupMentorsPanel } from "./GroupMentorsPanel"

function GroupWalletPanel({ group, canAdjust }: { group: Group; canAdjust: boolean }) {
  const [page, setPage] = useState(1)
  const wallet = useAccountQuery(useCallback(() => accountApi.groupWallet(group.id, page), [group.id, page]))
  return (
    <div className="account-workspace__stack">
      {wallet.data && <GlassCard variant="container_compact_6xl" heading={<h3>موجودی اشتراکی</h3>}>
        <strong className="account-workspace__balance">{formatCoins(wallet.data.balance)} <bdi>Beat Coin</bdi></strong>
      </GlassCard>}
      {canAdjust && <GlassCard variant="container_compact_6xl" heading={<h3>تنظیم موجودی گروه</h3>}>
        <AdjustmentForm shared save={(data) => accountApi.adjustGroup(group.id, data)} onSaved={() => {
          if (page === 1) void wallet.refresh()
          else setPage(1)
        }} />
      </GlassCard>}
      <CreditLedger entries={wallet.data?.results ?? []}
        controls={<AccountStatus loading={wallet.loading} error={wallet.error} retry={wallet.refresh} />}
        footer={<PageControls data={wallet.data} page={page} onPage={setPage} />}
        showEmpty={!!wallet.data} />
    </div>
  )
}

export function GroupDetails({ group, admin, canManageMembers, canAdjustWallet }: {
  group: Group; admin: boolean; canManageMembers: boolean; canAdjustWallet: boolean
}) {
  const [page, setPage] = useState(1)
  const [section, setSection] = useState("members")
  const searchId = useId()
  const [search, setSearch] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState<number>()
  const [editedMember, setEditedMember] = useState<GroupMember | null>()
  const members = useAccountQuery(useCallback(() => canManageMembers ? accountApi.groupMembers(group.id, page, search) : null, [canManageMembers, group.id, page, search]))
  const roles = useAccountQuery(useCallback(() => admin ? accountApi.allRoles() : null, [admin]))
  const toggleSpend = async (member: GroupMember) => {
    setError("")
    setBusy(member.id)
    try {
      await accountApi.changeSpending(group.id, member.id, !member.can_spend)
      void members.refresh()
    } catch (error) {
      setError(accountError(error))
    } finally {
      setBusy(undefined)
    }
  }
  const columns: GlassTableColumn<GroupMember>[] = [
    { key: "name", label: "عضو", render: (member) => <strong><bdi>{member.user_name || member.username}</bdi></strong> },
    { key: "roles", label: "نقش‌ها", render: (member) => member.roles.map((role) => role.label).join("، ") || "عضو" },
    { key: "status", label: "وضعیت", render: (member) => member.active ? "فعال" : "غیرفعال" },
    { key: "actions", label: "مدیریت", align: "center", action: true, render: (member) => (
      <>
        <GlassButton density="mini" isLoading={busy === member.id} isDisabled={!member.active || busy !== undefined}
          onPress={() => void toggleSpend(member)}>{member.can_spend ? "لغو اجازه برداشت" : "اجازه برداشت"}</GlassButton>
        {admin && <GlassButton density="mini" onPress={() => setEditedMember(member)}>ویرایش عضویت</GlassButton>}
      </>
    ) },
  ]
  return (
    <section className="account-workspace__section">
      <h2>{group.name}</h2>
      {!canManageMembers ? <GroupWalletPanel group={group} canAdjust={canAdjustWallet} /> : <GlassTabs aria-label="مدیریت گروه" selectedKey={section} onSelectionChange={(key) => setSection(String(key))}>
        <Tab title="اعضا" key="members">
          <GlassTable label="اعضای گروه" variant="container_standard_6xl" rows={members.data?.results ?? []} columns={columns} rowKey={(member) => member.id}
            controls={<div className="account-workspace__section">
              <TablePanelHeading>
                <h3>اعضای گروه</h3>
                <SearchInput className="ui-input-shell--persian"
                  inputProps={{ id: searchId, type: "search", "aria-label": "جستجوی اعضا" }}
                  value={search} placeholder="نام یا نام کاربری" onChange={(value) => {
                    setSearch(value)
                    setPage(1)
                  }} />
                {admin && <GlassButton emphasis="primary" color="primary" isDisabled={!roles.data} onPress={() => setEditedMember(null)}>افزودن عضو</GlassButton>}
              </TablePanelHeading>
              <AccountStatus loading={members.loading || roles.loading} error={error || members.error || roles.error}
                retry={() => { void members.refresh(); if (admin) void roles.refresh() }} />
              {editedMember !== undefined && roles.data && (
                <GroupMemberForm key={editedMember?.id ?? "new"} group={group.id} member={editedMember}
                  roles={roles.data.filter((role) => role.scope === "group")}
                  close={() => setEditedMember(undefined)} onSaved={() => void members.refresh()} />
              )}
            </div>}
            footer={<PageControls data={members.data} page={page} onPage={setPage} />}
            empty={members.data && <p>عضوی یافت نشد.</p>} />
        </Tab>
        <Tab title="اعتبار اشتراکی" key="wallet"><GroupWalletPanel group={group} canAdjust={canAdjustWallet} /></Tab>
        {admin && <Tab title="استاد و دانشجو" key="mentors">
          <GroupMentorsPanel group={group.id} names={Object.fromEntries((members.data?.results ?? []).map(
            (member) => [member.id, member.user_name || member.username],
          ))} />
        </Tab>}
      </GlassTabs>}
    </section>
  )
}
