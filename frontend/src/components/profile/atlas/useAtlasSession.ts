import { useEffect } from "react";

import { useAccountQuery } from "../shared/useAccountQuery";

import { openAtlasSession } from "./atlasApi";

export function useAtlasSession() {
  const session = useAccountQuery(openAtlasSession);
  const { data, refreshInBackground } = session;

  useEffect(() => {
    if (!data) return;
    const renew = () => {
      if (document.visibilityState === "visible") void refreshInBackground();
    };
    const timer = window.setInterval(renew, 120_000);

    document.addEventListener("visibilitychange", renew);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", renew);
    };
  }, [data, refreshInBackground]);

  return session;
}
