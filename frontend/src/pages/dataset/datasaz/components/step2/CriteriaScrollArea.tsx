import type { ContainerVariant } from "@/components/ui/containerVariant";

import { useRef, type ReactNode, type RefObject } from "react";

import { useCriteriaScrollEdges } from "../../hooks/useCriteriaScrollEdges";

interface CriteriaScrollAreaProps {
  variant: "tabs" | "windows";
  children: ReactNode;
  label?: string;
  scrollRef?: RefObject<HTMLDivElement>;
  frameVariant?: ContainerVariant;
}

export function CriteriaScrollArea({
  variant,
  children,
  label,
  scrollRef,
  frameVariant = "container_compact_2xl",
}: CriteriaScrollAreaProps) {
  const localRef = useRef<HTMLDivElement>(null);
  const viewportRef = scrollRef ?? localRef;
  const thumbRef = useCriteriaScrollEdges(viewportRef);
  const contentClass =
    variant === "tabs"
      ? "s2-criteria-tabs__list"
      : "s2-criteria-windows__stack";

  return (
    <div
      className={`container-scroll-frame ${frameVariant} s2-criteria-scroll-frame s2-criteria-scroll-frame--${variant}`}
    >
      <div
        ref={viewportRef}
        aria-label={label}
        className={`container-scroll-viewport s2-criteria-${variant} custom-scrollbar`}
        role={label ? "region" : undefined}
        tabIndex={label ? 0 : undefined}
      >
        <div className={`container-scroll-stack ${contentClass}`}>
          {children}
        </div>
      </div>
      <div aria-hidden="true" className="s2-criteria-scrollbar">
        <span ref={thumbRef} />
      </div>
    </div>
  );
}
