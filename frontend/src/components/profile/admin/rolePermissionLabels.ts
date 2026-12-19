import type { Role, RolePermission } from "@/types/account"

export const scopeLabels: Record<Role["scope"], string> = {
  platform: "سامانه",
  group: "گروه پژوهشی",
}

const normalize = (value: string) => value.toLocaleLowerCase("fa")
  .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[._\-\s\u200c]+/g, " ").trim()

export function searchPermissions(permissions: RolePermission[], query: string) {
  const words = normalize(query).split(" ").filter(Boolean)
  return permissions.filter(({ label, code, scope, description }) => {
    const text = normalize([label, code, scopeLabels[scope], description].join(" "))
    return words.every((word) => text.includes(word))
  })
}
