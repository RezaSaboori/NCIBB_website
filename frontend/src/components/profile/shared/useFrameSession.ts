import { useEffect } from "react";

import { useAccountQuery } from "./useAccountQuery";

export function useFrameSession<T>(openSession: () => Promise<T>) {
  const session = useAccountQuery(openSession);
  const { data, refreshInBackground } = session;
  const ready = Boolean(data);

  useEffect(() => {
    if (!ready) return;
    const renew = () => {
      if (document.visibilityState === "visible") void refreshInBackground();
    };
    const timer = window.setInterval(renew, 120_000);

    document.addEventListener("visibilitychange", renew);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", renew);
    };
  }, [ready, refreshInBackground]);

  return session;
}
