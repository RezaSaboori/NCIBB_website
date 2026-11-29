import type { ReactElement } from "react";

import { GlassSettingsPopover } from "@/components/ui/GlassSettingsPopover";

import {
  DatasetSearchOptionsPanel,
  type DatasetSearchOptionsPanelProps,
} from "./DatasetSearchOptionsPanel";

interface DatasetSearchOptionsProps extends DatasetSearchOptionsPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
}

export function DatasetSearchOptions({
  open,
  onOpenChange,
  trigger,
  ...panelProps
}: DatasetSearchOptionsProps) {
  return (
    <GlassSettingsPopover
      dir="rtl"
      label="تنظیمات جستجو"
      open={open}
      trigger={trigger}
      onOpenChange={onOpenChange}
    >
      <DatasetSearchOptionsPanel {...panelProps} />
    </GlassSettingsPopover>
  );
}
