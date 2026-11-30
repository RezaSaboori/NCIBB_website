import { useSyncExternalStore } from "react";
import { MOBILE_MEDIA_QUERY } from "@/config/responsive";

import { CriteriaWindowButton } from "./CriteriaWindowButton";

function subscribe(notify: () => void) {
  const media = window.matchMedia(MOBILE_MEDIA_QUERY);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function isMobileLayout() {
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

interface CriteriaWindowFooterProps {
  onSubmit: () => void;
  onDelete: () => void;
  mode?: { advanced: boolean; onChange?: () => void };
}

export function CriteriaWindowFooter({ onSubmit, onDelete, mode }: CriteriaWindowFooterProps) {
  const mobile = useSyncExternalStore(subscribe, isMobileLayout, () => false);
  const actions = (
    <div key="actions" className="s2-criteria-window__footer-left">
      <CriteriaWindowButton emphasis="primary" surface="blue-glass" onClick={onSubmit}>
        Submit
      </CriteriaWindowButton>
      <CriteriaWindowButton surface="red-glass" onClick={onDelete}>
        Delete
      </CriteriaWindowButton>
    </div>
  );
  const toggle = mode && (
    <CriteriaWindowButton key="mode" surface={mode.advanced ? "glass" : "opal-glass"} onClick={mode.onChange}>
      {mode.advanced ? "Enter Simple Mode" : "Enter Advanced Mode"}
    </CriteriaWindowButton>
  );

  return (
    <div className="container__footer s2-criteria-window__footer">
      {mobile ? [toggle, actions] : [actions, toggle]}
    </div>
  );
}
