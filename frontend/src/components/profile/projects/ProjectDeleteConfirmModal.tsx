import React from "react";
import { createPortal } from "react-dom";
import { CloseButton } from "@/components/ui/iconButtons";
import "@/components/ui/GlassButton.css";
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
  return createPortal(
    <div className="dz-modal-overlay" onClick={onCancel}>
      <div
        className="glass dz-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
      >
        {/* Header */}
        <div className="dz-modal__header">
          <span id="profile-modal-title" className="dz-modal__title">
            تأیید حذف
          </span>
          <CloseButton
            size="var(--control-height)"
            inset
            aria-label="بستن"
            onClick={onCancel}
          />
        </div>

        {/* Body */}
        <div className="dz-modal__body">
          <p className="dz-modal__message" dir="rtl" style={{ textAlign: "right" }}>
            آیا از حذف پروژه{" "}
            <strong className="dz-modal__item-name">«{project.name}»</strong>{" "}
            مطمئن هستید؟
          </p>
        </div>

        {/* Footer */}
        <div className="dz-modal__footer ui-button-row">
          <button
            className="glass ui-control-button dz-modal__btn dz-modal__btn--cancel"
            onClick={onCancel}
            type="button"
          >
            لغو
          </button>
          <button
            className="red-glass ui-control-button dz-modal__btn dz-modal__btn--delete"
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
