import { useLayoutEffect, useRef, type ReactNode } from "react"

export function TablePanelHeading({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const heading = ref.current
    if (!heading) return
    const search = heading.querySelector<HTMLElement>(":scope > .ui-search-input")
    if (!search) return
    const sides = Array.from(heading.children).filter((child) => child !== search)

    const measure = () => {
      const gap = parseFloat(getComputedStyle(heading).columnGap)
      const minimum = parseFloat(getComputedStyle(search).getPropertyValue("--table-search-min"))
      const required = sides.reduce((width, side) => width + side.getBoundingClientRect().width + gap, minimum)
      heading.toggleAttribute("data-search-wrapped", required > heading.clientWidth)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(heading)
    sides.forEach((side) => observer.observe(side))
    measure()
    return () => observer.disconnect()
  }, [children])

  return <div ref={ref} className="table-panel-heading">{children}</div>
}
