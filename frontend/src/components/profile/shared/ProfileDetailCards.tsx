import type { ReactNode } from "react"
import { GlassCard } from "@/components/ui/GlassCard"
import type { ContainerVariant } from "@/components/ui/containerVariant"
import "./ProfileDetailCards.css"

interface ProfileDetail {
  label: string
  value: ReactNode
  footer?: ReactNode
  fullWidthOnMobile?: boolean
}

export function ProfileDetailCards({ items, variant = "container_compact_lg" }: {
  items: ProfileDetail[]
  variant?: ContainerVariant
}) {
  return (
    <div className="profile-detail-cards">
      {items.map(({ label, value, footer, fullWidthOnMobile }) => (
        <GlassCard key={label} variant={variant} heading={<h3>{label}</h3>} footer={footer}
          className={fullWidthOnMobile ? "profile-detail-card profile-detail-card--wide-mobile" : "profile-detail-card"}>
          {value}
        </GlassCard>
      ))}
    </div>
  )
}
