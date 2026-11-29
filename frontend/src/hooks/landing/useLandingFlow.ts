import { useSyncExternalStore } from "react"
import { MOBILE_MEDIA_QUERY } from "@/config/responsive"

const query = `${MOBILE_MEDIA_QUERY}, (prefers-reduced-motion: reduce)`

function subscribe(notify: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener("change", notify)
  return () => media.removeEventListener("change", notify)
}

function getSnapshot() {
  return window.matchMedia(query).matches
}

export function useLandingFlow() {
  return useSyncExternalStore(subscribe, getSnapshot, () => true)
}
