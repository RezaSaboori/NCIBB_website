import { useLayoutEffect, type RefObject } from "react"

export function useHorizontalScroll(
  viewport: RefObject<HTMLDivElement>,
  edgeSurface: RefObject<HTMLElement> | undefined,
  hasContent: boolean,
) {
  useLayoutEffect(() => {
    const scrollport = viewport.current
    const content = scrollport?.firstElementChild
    if (!scrollport || !content || !hasContent) return

    let frame = 0
    let overflows = false

    const syncPosition = () => {
      const surface = (edgeSurface?.current ?? scrollport).getBoundingClientRect()
      const inset = parseFloat(window.getComputedStyle(scrollport).getPropertyValue("--horizontal-scroll-edge-inset"))
      const updates = Array.from(scrollport.querySelectorAll<HTMLElement>("[data-scroll-edge-item]"), (item) => {
        const bounds = item.getBoundingClientRect()
        const left = !overflows ? 0 : Math.max(0, surface.left + inset - bounds.left)
        const right = !overflows ? 0 : Math.max(0, bounds.right - surface.right + inset)
        return { item, left, right }
      })
      const tailClearance = parseFloat(getComputedStyle(scrollport).getPropertyValue("--scroll-tail-clearance")) || 0
      const tailEdge = scrollport.getBoundingClientRect().top + scrollport.clientTop + scrollport.clientHeight - tailClearance
      const paintClearance = parseFloat(getComputedStyle(scrollport).getPropertyValue("--scroll-tail-paint-clearance")) || 0
      const tailItems = Array.from(scrollport.querySelectorAll<HTMLElement>("[data-scroll-tail-item]"), (item) => {
        const cut = item.getBoundingClientRect().bottom - tailEdge
        return { item, cut, clipped: tailClearance > 0 && overflows && cut > -paintClearance }
      })
      for (const { item, left, right } of updates) {
        if (item.dataset.scrollEdgeItem === "whole") {
          item.toggleAttribute("data-scroll-edge-hidden", left > 0.5 || right > 0.5)
        } else {
          item.toggleAttribute("data-scroll-edge-clipped", left > 0.5 || right > 0.5)
          item.style.setProperty("--scroll-edge-left", `${left}px`)
          item.style.setProperty("--scroll-edge-right", `${right}px`)
        }
      }
      for (const { item, cut, clipped } of tailItems) {
        item.toggleAttribute("data-scroll-tail-clipped", clipped)
        if (clipped) item.style.setProperty("--scroll-tail-cut", `${cut}px`)
      }
    }

    const measure = () => {
      const width = scrollport.clientWidth
      const range = scrollport.scrollWidth - width
      scrollport.style.setProperty("--horizontal-scroll-viewport-width", `${width}px`)
      overflows = range > 1
      syncPosition()
    }
    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        syncPosition()
      })
    }
    const revealFocusedItem = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement)) return
      const item = event.target.closest<HTMLElement>("[data-scroll-edge-hidden], [data-scroll-edge-clipped]")
      item?.scrollIntoView({ block: "nearest", inline: "center" })
      schedule()
    }

    const observer = new ResizeObserver(measure)
    observer.observe(scrollport)
    observer.observe(content)
    const changes = new MutationObserver(schedule)
    changes.observe(content, { childList: true, characterData: true, subtree: true })
    scrollport.addEventListener("scroll", schedule, { passive: true })
    scrollport.addEventListener("focusin", revealFocusedItem)
    measure()

    return () => {
      observer.disconnect()
      changes.disconnect()
      cancelAnimationFrame(frame)
      scrollport.removeEventListener("scroll", schedule)
      scrollport.removeEventListener("focusin", revealFocusedItem)
    }
  }, [edgeSurface, hasContent, viewport])
}
