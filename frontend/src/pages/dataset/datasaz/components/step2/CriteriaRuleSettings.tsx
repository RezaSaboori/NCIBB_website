import { useEffect, useState } from "react";
import { MOBILE_MEDIA_QUERY } from "@/config/responsive";

import { GlassButton } from "@/components/ui/GlassButton";
import { GlassSettingsPopover } from "@/components/ui/GlassSettingsPopover";
import { CloseButton } from "@/components/ui/iconButtons";
import { GlassIconButton } from "@/components/ui/iconButtons/GlassIconButton";

import { CriteriaRequiredControl } from "./CriteriaRequiredControl";

export function CriteriaRuleSettings({ checked, onChange, onDelete }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  onDelete?: () => void;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    const mobile = window.matchMedia(MOBILE_MEDIA_QUERY);
    const closeOnDesktop = () => {
      if (!mobile.matches) setOpen(false);
    };

    closeOnDesktop();
    mobile.addEventListener("change", closeOnDesktop);
    return () => mobile.removeEventListener("change", closeOnDesktop);
  }, [open]);

  const deleteRule = () => {
    setOpen(false);
    onDelete?.();
  };

  return (
    <div className="s2-rule-settings">
      {/* The app's RTL overlay locale resolves bottom-start to the physical right edge. */}
      <GlassSettingsPopover
        shouldFlip
        dir="ltr"
        label="Rule settings"
        open={open}
        placement="bottom-start"
        surfaceClassName="s2-rule-settings__popover"
        trigger={
          <GlassIconButton
            action="settings"
            aria-label="Rule settings"
            className="s2-rule-settings__trigger"
            size="var(--control-height)"
          />
        }
        onOpenChange={setOpen}
      >
        <div className="s2-rule-settings__content" lang="en">
          <div className="s2-rule-settings__header">
            <h2>Rule settings</h2>
            <CloseButton
              inset
              aria-label="Close"
              className="s2-rule-settings__close"
              size="var(--control-height)"
              onClick={() => setOpen(false)}
            />
          </div>
          <div className="s2-rule-settings__body">
            <CriteriaRequiredControl checked={checked} onChange={onChange} />
            <GlassButton
              density="compact"
              className="s2-rule-settings__delete"
              color="danger"
              isDisabled={!onDelete}
              type="button"
              onPress={deleteRule}
            >
              Delete rule
            </GlassButton>
          </div>
        </div>
      </GlassSettingsPopover>
    </div>
  );
}
