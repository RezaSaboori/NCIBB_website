import { useLayoutEffect, type RefObject } from "react"
import { observeGlassTabIndicator } from "@/components/ui/observeGlassTabIndicator"

export function useActiveIndicator(menu: RefObject<HTMLDivElement>) {
  useLayoutEffect(() => {
    const rail = menu.current
    if (rail) return observeGlassTabIndicator(rail, "[aria-current='page']")
  }, [menu])
}
