import { useSyncExternalStore } from "react";

const phonePortrait =
  "(max-width: 600px) and (orientation: portrait) and (pointer: coarse)";

function subscribe(callback: () => void) {
  const query = window.matchMedia(phonePortrait);

  query.addEventListener("change", callback);

  return () => query.removeEventListener("change", callback);
}

export function usePhonePortrait() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(phonePortrait).matches,
    () => false,
  );
}
