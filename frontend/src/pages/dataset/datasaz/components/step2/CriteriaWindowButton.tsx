import type { ReactNode } from "react";

import "@/components/ui/GlassButton.css";

interface CriteriaWindowButtonProps {
  children: ReactNode;
  surface: "blue-glass" | "red-glass" | "opal-glass" | "glass";
  emphasis?: "primary";
  onClick?: () => void;
}

export function CriteriaWindowButton({
  children,
  surface,
  emphasis,
  onClick,
}: CriteriaWindowButtonProps) {
  return (
    <button className={`ui-control-button ${surface} s2-criteria-window__btn`} data-control-emphasis={emphasis} type="button" onClick={onClick}>
      {children}
    </button>
  );
}
