import { useEffect, useId, useRef } from "react";

import { ModalCloseButton } from "../iconButtons";

export function SimulatorRotationPrompt({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  const label = useId();
  const description = useId();
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const button = closeButton.current;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };

    button?.focus({ preventScroll: true });
    button?.addEventListener("keydown", handleKey);

    return () => button?.removeEventListener("keydown", handleKey);
  }, [onDismiss]);

  return (
    <div className="computer-simulator__prompt-layer" dir="rtl" lang="fa">
      <section
        aria-describedby={description}
        aria-labelledby={label}
        className="glass-transparent modal_container container_compact_2xl computer-simulator__prompt"
        role="dialog"
      >
        <header className="container__header modal-heading modal-heading--close-start">
          <ModalCloseButton
            ref={closeButton}
            aria-label="بستن"
            onClick={onDismiss}
          />
          <h2 className="modal-heading__title" id={label}>
            توجه
          </h2>
        </header>
        <div className="container__body">
          <p id={description}>برای فضای بیشتر، گوشی را افقی کنید.</p>
        </div>
      </section>
    </div>
  );
}
