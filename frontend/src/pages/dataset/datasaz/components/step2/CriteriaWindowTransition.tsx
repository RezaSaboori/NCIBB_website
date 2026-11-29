import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion, useIsPresent } from "framer-motion";

import { useReducedMotionPreference } from "@/components/ui/motion/useReducedMotionPreference";

const collapsed = { height: 0, opacity: 0 };
const expanded = { height: "auto", opacity: 1 };

export function CriteriaWindowTransition({ id, tabId, children }: {
  id: number;
  tabId: string;
  children: ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const present = useIsPresent();
  const reducedMotion = useReducedMotionPreference();
  const [animating, setAnimating] = useState(false);

  useLayoutEffect(() => {
    const frame = frameRef.current;

    if (!frame) return;
    if (!present && frame.contains(document.activeElement)) {
      document.getElementById(tabId)?.focus({ preventScroll: true });
    }
    frame.inert = !present;
  }, [present, tabId]);

  return (
    <motion.div
      ref={frameRef}
      animate={expanded}
      data-criteria-id={present ? id : undefined}
      exit={collapsed}
      id={`${tabId}-window`}
      initial={reducedMotion ? false : collapsed}
      style={{ overflow: !reducedMotion && (animating || !present) ? "clip" : "visible" }}
      transition={{
        height: { duration: reducedMotion ? 0 : present ? 0.24 : 0.18, ease: [0.2, 0.8, 0.2, 1] },
        opacity: { duration: reducedMotion ? 0 : 0.13, ease: "easeOut" },
      }}
      onAnimationComplete={() => setAnimating(false)}
      onAnimationStart={() => setAnimating(true)}
    >
      {children}
    </motion.div>
  );
}
