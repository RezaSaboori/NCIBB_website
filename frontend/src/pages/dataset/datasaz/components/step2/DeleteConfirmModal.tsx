import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { CloseButton } from "@/components/ui/iconButtons";
import "@/components/ui/GlassButton.css";
import "@/components/ui/ConfirmDialog.css";

interface DeleteConfirmModalProps {
  itemLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  itemLabel,
  onConfirm,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const opener = document.activeElement;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  return createPortal(
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Backdrop clicks supplement Escape and the visible Cancel button.
    <dialog
      ref={dialogRef}
      className="confirm-dialog-overlay"
      aria-labelledby={titleId}
      onClick={(event) => { if (event.target === event.currentTarget) onCancel(); }}
      onCancel={(event) => { event.preventDefault(); onCancel(); }}
    >
      <div className="glass modal_container container_compact_6xl confirm-dialog" dir="ltr" lang="en">
        {/* Header */}
        <div className="container__header confirm-dialog__header">
          <h2 id={titleId} className="confirm-dialog__title">
            Confirm Delete
          </h2>
          <CloseButton
            size="var(--control-height)"
            inset
            aria-label="Close"
            onClick={onCancel}
          />
        </div>

        {/* Body */}
        <div className="container__body container-scroll-viewport">
          <p className="confirm-dialog__message">
            Are you sure you want to delete{" "}
            <bdi className="confirm-dialog__item-name">{itemLabel}</bdi>?
          </p>
        </div>

        {/* Footer */}
        <div className="container__footer confirm-dialog__footer ui-button-row">
          <button
            ref={cancelRef}
            className="glass ui-control-button confirm-dialog__btn confirm-dialog__btn--cancel"
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button
            className="red-glass ui-control-button confirm-dialog__btn confirm-dialog__btn--delete"
            data-control-emphasis="primary"
            onClick={onConfirm}
            type="button"
          >
            Delete
          </button>
        </div>
      </div>
    </dialog>,
    document.body
  );
};
