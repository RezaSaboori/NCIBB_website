import { useEffect, useRef, useState } from "react";

export function useSimulatorFullscreen() {
  const dialog = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const sync = () => {
      setExpanded(
        document.fullscreenElement === surface.current ||
          Boolean(dialog.current?.open),
      );
    };

    document.addEventListener("fullscreenchange", sync);

    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  async function toggleFullscreen() {
    const dialogElement = dialog.current;
    const element = surface.current;

    if (!dialogElement || !element || pending.current) return;
    if (dialogElement.open) {
      dialogElement.close();

      return;
    }
    if (document.fullscreenElement === element) {
      await document.exitFullscreen().catch(() => undefined);

      return;
    }

    pending.current = true;
    try {
      if (document.fullscreenEnabled && element.requestFullscreen) {
        await element.requestFullscreen({ navigationUI: "hide" });

        return;
      }
    } catch {
      // A rejected native request still allows the simulator's dialog to expand.
    } finally {
      pending.current = false;
    }

    if (dialogElement.isConnected) {
      dialogElement.showModal();
      setExpanded(true);
    }
  }

  return {
    dialog,
    surface,
    expanded,
    toggleFullscreen,
    closeFullscreen: () => setExpanded(false),
  };
}
