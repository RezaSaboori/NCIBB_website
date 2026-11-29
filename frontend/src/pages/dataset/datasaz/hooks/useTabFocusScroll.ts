/* useTabFocusScroll.ts
 * Manages tab grow/shrink state with outside-click collapse,
 * and scrolls a windows container to the matching window when a tab is clicked.
 */
import { useCallback, useEffect, useRef } from "react";
import { MOBILE_MEDIA_QUERY } from "@/config/responsive"

import { scrollToCriteria } from "../utils/scrollToCriteria";

interface UseTabFocusScrollOptions {
  setSelectedId: (id: number | null) => void;
  expandedIds: Set<number>;
  windowsContainerRef: React.RefObject<HTMLDivElement | null>;
  spotlightOpenRef?: React.RefObject<boolean>;
}

export function useTabFocusScroll({
  setSelectedId,
  expandedIds,
  windowsContainerRef,
  spotlightOpenRef,
}: UseTabFocusScrollOptions) {
  const pendingScrollId = useRef<number | null>(null);

  // Collapse selected tab on outside click.
  // Guard: if the click target is inside a spotlight overlay (.s2-spotlight)
  // — i.e. the user just selected a suggestion — do NOT collapse.
  // Suppress outside-click collapse for one tick after spotlight closes
  const suppressNextCollapseRef = useRef(false);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (suppressNextCollapseRef.current) {
        suppressNextCollapseRef.current = false;
        return;
      }
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const clickedCriteriaControl = target.closest(
        ".s2-criteria-tab, .s2-add-criteria-tab, [data-criteria-preview], .ui-dropdown__panel, [role='dialog']"
      );
      // Keep the tabs stationary while the pointer activates a control in a window.
      if (clickedCriteriaControl || windowsContainerRef.current?.contains(target)) return;

      // If spotlight is currently open, any click inside it must not collapse.
      if (spotlightOpenRef?.current) return;

      setSelectedId(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [setSelectedId, spotlightOpenRef, windowsContainerRef]);

  const scrollToWindow = useCallback(
    (id: number, expanded = false) => {
      const target = windowsContainerRef.current?.querySelector<HTMLElement>(
        `[data-criteria-id="${id}"]`
      );
      if (!target) return;
      const alignAtTop = expanded && window.matchMedia(MOBILE_MEDIA_QUERY).matches;
      scrollToCriteria(target, alignAtTop ? "start" : "nearest");
    },
    [windowsContainerRef]
  );

  const queueWindowScroll = useCallback((id: number | null) => {
    pendingScrollId.current = id;
  }, []);

  useEffect(() => {
    if (pendingScrollId.current === null) return;
    const id = pendingScrollId.current;
    const frame = requestAnimationFrame(() => {
      if (pendingScrollId.current !== id) return;
      pendingScrollId.current = null;
      if (expandedIds.has(id)) scrollToWindow(id, true);
    });
    return () => cancelAnimationFrame(frame);
  }, [expandedIds, scrollToWindow]);

  return { scrollToWindow, queueWindowScroll, suppressNextCollapseRef };
}
