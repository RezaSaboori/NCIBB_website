import type { ReactNode } from "react"

export function ScrollEdgeItem({ children, className, keepWhole }: {
  children: ReactNode
  className?: string
  keepWhole?: boolean
}) {
  return (
    <div className={className} data-scroll-edge-item={keepWhole ? "whole" : "clip"}>
      {children}
    </div>
  )
}
