import { useLayoutEffect, useState, type RefObject } from "react"
import { TOUCH_MEDIA_QUERY } from "@/config/responsive"

export function useReplyInputSize(input: RefObject<HTMLTextAreaElement>, content: string, expanded: boolean, onExpand: (value: boolean) => void) {
  const [canExpand, setCanExpand] = useState(false)

  useLayoutEffect(() => {
    const field = input.current
    if (!field) return
    const measure = () => {
      const scrollOffset = field.scrollTop
      field.style.blockSize = "0px"
      field.style.maxBlockSize = "var(--reply-collapsed-limit)"
      const naturalSize = field.value ? field.scrollHeight : 0
      const cap = Number.parseFloat(getComputedStyle(field).maxBlockSize)
      const overflowing = naturalSize > cap
      field.style.maxBlockSize = ""
      field.style.blockSize = expanded && overflowing ? "" : `${Math.min(naturalSize, cap)}px`
      field.scrollTop = scrollOffset
      setCanExpand(overflowing)
      if (expanded && !overflowing) onExpand(false)
    }

    measure()
    let width = field.offsetWidth
    const resize = new ResizeObserver(() => {
      if (width === field.offsetWidth) return
      width = field.offsetWidth
      measure()
    })
    resize.observe(field)
    const touchSizing = window.matchMedia(TOUCH_MEDIA_QUERY)
    touchSizing.addEventListener("change", measure)
    document.fonts?.addEventListener("loadingdone", measure)
    return () => {
      resize.disconnect()
      touchSizing.removeEventListener("change", measure)
      document.fonts?.removeEventListener("loadingdone", measure)
    }
  }, [input, content, expanded, onExpand])

  return canExpand
}
