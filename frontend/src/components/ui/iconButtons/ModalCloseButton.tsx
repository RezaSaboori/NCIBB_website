import type { IconButtonProps } from "./GlassIconButton";

import { forwardRef } from "react";

import { CloseButton } from "./CloseButton";

export const ModalCloseButton = forwardRef<
  HTMLButtonElement,
  Omit<IconButtonProps, "size" | "inset" | "density">
>(function ModalCloseButton({ className = "", ...props }, ref) {
  return (
    <CloseButton
      {...props}
      ref={ref}
      className={`ui-modal-close-button ${className}`}
      density="micro"
    />
  );
});
