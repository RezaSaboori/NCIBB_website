import React, { useId } from "react";
import { createPortal } from "react-dom";
import { ModalCloseButton } from "@/components/ui/iconButtons";
import "@/components/ui/GlassButton.css";
import "@/components/ui/ConfirmDialog.css";
import type { UserProject } from "../../../types/profile.types";

interface ProjectDeleteConfirmModalProps {
  project: UserProject;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ProjectDeleteConfirmModal: React.FC<ProjectDeleteConfirmModalProps> = ({
  project,
  onConfirm,
  onCancel,
}) => {
  const titleId = useId();

  return createPortal(
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- This overlay handles pointer dismissal.
    <div className="confirm-dialog-overlay" onClick={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div
        className="glass-transparent modal_container container_compact_6xl confirm-dialog"
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {/* Header */}
        <div className="container__header modal-heading">
          <span id={titleId} className="modal-heading__title confirm-dialog__title">
            تأیید حذف
          </span>
          <ModalCloseButton
            aria-label="بستن"
            onClick={onCancel}
          />
        </div>

        {/* Body */}
        <div className="container__body container-scroll-viewport">
          <p className="confirm-dialog__message" dir="rtl">
            آیا از حذف پروژه{" "}
            <strong className="confirm-dialog__item-name">«{project.name}»</strong>{" "}
            مطمئن هستید؟
          </p>
        </div>

        {/* Footer */}
        <div className="container__footer confirm-dialog__footer ui-button-row">
          <button
            className="glass ui-control-button confirm-dialog__btn confirm-dialog__btn--cancel"
            onClick={onCancel}
            type="button"
          >
            لغو
          </button>
          <button
            className="red-glass ui-control-button confirm-dialog__btn confirm-dialog__btn--delete"
            data-control-emphasis="primary"
            onClick={onConfirm}
            type="button"
          >
            حذف
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
