import { type ReactNode, type RefObject } from "react"
import { useHorizontalScroll } from "./useHorizontalScroll"
import "./HorizontalScrollViewport.css"

interface HorizontalScrollViewportProps {
  viewport: RefObject<HTMLDivElement>
  edgeSurface?: RefObject<HTMLElement>
  label: string
  hasContent: boolean
  className?: string
  children: ReactNode
}

export function HorizontalScrollViewport({
  viewport, edgeSurface, label, hasContent, className = "", children,
}: HorizontalScrollViewportProps) {
  useHorizontalScroll(viewport, edgeSurface, hasContent)

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The scroll region needs a keyboard tab stop.
    <div ref={viewport} className={`horizontal-scroll-viewport custom-scrollbar ${className}`}
      tabIndex={hasContent ? 0 : undefined} role="region" aria-label={label}>
      {children}
    </div>
  )
}
