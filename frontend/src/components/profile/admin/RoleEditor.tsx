import { useId, useState, type FormEvent } from "react"
import { GlassButton } from "@/components/ui/GlassButton"
import { GlassChoice, SearchInput, SingleLineInput } from "@/components/ui/inputs"
import { accountApi, accountError } from "@/dataset_services/accountApi"
import type { Role, RolePermission } from "@/types/account"
import { AccountStatus } from "../shared/AccountStatus"
import { ProfileModal } from "../shared/ProfileModal"
import { scopeLabels, searchPermissions } from "./rolePermissionLabels"

export function RoleEditor({ role, catalog, isOpen, onClose, onSaved }: {
  role: Role | null; catalog: RolePermission[]; isOpen: boolean; onClose: () => void; onSaved: () => void
}) {
  const formId = useId()
  const [scope, setScope] = useState<Role["scope"]>(role?.scope ?? "platform")
  const [code, setCode] = useState(role?.code ?? "")
  const [label, setLabel] = useState(role?.label ?? "")
  const [capabilities, setCapabilities] = useState(role?.capabilities ?? [])
  const [search, setSearch] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const visible = searchPermissions(catalog, search)
  const dirty = !role || role.label !== label.trim() || role.capabilities.length !== capabilities.length ||
    capabilities.some((value) => !role.capabilities.includes(value))
  const canSave = dirty && !saving && !!label.trim() && !!code.trim()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave) return
    setSaving(true)
    setError("")
    try {
      if (role) await accountApi.editRole(role.id, { label: label.trim(), capabilities })
      else await accountApi.createRole({ scope, code, label: label.trim(), capabilities })
      onSaved()
      onClose()
    } catch (requestError) {
      setError(accountError(requestError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <ProfileModal title={role ? `ویرایش نقش ${role.label}` : "نقش جدید"} size="2xl" isOpen={isOpen}
      onClose={onClose} footer={<>
        <span className="role-management__selection" role="status">{capabilities.length.toLocaleString("fa-IR")} مجوز انتخاب شده</span>
        <GlassButton type="submit" form={formId} emphasis="primary" color="primary" isLoading={saving} isDisabled={!canSave}>ذخیره نقش</GlassButton>
        <GlassButton type="button" onPress={onClose} isDisabled={saving}>انصراف</GlassButton>
      </>}>
      <form id={formId} className="account-workspace__form" onSubmit={(event) => void submit(event)}>
        <div className="account-workspace__fields">
          <label htmlFor={`${formId}-name`}>نام نقش
            <SingleLineInput id={`${formId}-name`} required maxLength={100} disabled={saving} value={label}
              onChange={(event) => setLabel(event.target.value)} />
          </label>
          <label htmlFor={`${formId}-code`}>شناسه نقش
            <SingleLineInput id={`${formId}-code`} required dir="ltr" maxLength={48} pattern="[a-zA-Z0-9_\\-]+"
              disabled={!!role || saving} value={code} onChange={(event) => setCode(event.target.value)} />
          </label>
        </div>
        {role ? <p className="account-workspace__muted">دامنه {scopeLabels[scope]}</p> : (
          <fieldset className="account-workspace__scope" disabled={saving}>
            <legend>دامنه نقش</legend>
            {(["platform", "group"] as const).map((value) => (
              <GlassChoice key={value} type="radio" name="role-scope" label={scopeLabels[value]} checked={scope === value}
                onChange={() => { setScope(value); setCapabilities([]); setSearch("") }} />
            ))}
          </fieldset>
        )}
        <fieldset className="role-management__permissions" disabled={saving}>
          <legend>مجوزهای این نقش</legend>
          <label className="account-workspace__form" htmlFor={`${formId}-search`}>
            جستجو در مجوزهای این نقش
            <SearchInput inputProps={{ id: `${formId}-search`, type: "search" }} value={search} onChange={setSearch}
              placeholder="نام، شناسه یا شرح مجوز" />
          </label>
          <div className="role-management__options">
            {visible.map((permission) => {
              const disabled = permission.scope !== scope
              const description = `${formId}-${permission.code}`
              return (
                <div className="role-management__option" key={permission.code}>
                  <GlassChoice label={permission.label} aria-describedby={description} disabled={disabled}
                    checked={capabilities.includes(permission.code)} onChange={(event) => {
                      const checked = event.target.checked
                      setCapabilities((current) => checked ? [...current, permission.code] : current.filter((value) => value !== permission.code))
                    }} />
                  <div id={description} className="role-management__identity">
                    <bdi dir="ltr">{permission.code}</bdi>
                    <p>{permission.description}</p>
                    {disabled && <span>فقط برای نقش‌های {scopeLabels[permission.scope]}</span>}
                  </div>
                </div>
              )
            })}
            {!visible.length && <p role="status">مجوزی مطابق جستجو یافت نشد.</p>}
          </div>
        </fieldset>
        <AccountStatus error={error} />
      </form>
    </ProfileModal>
  )
}
