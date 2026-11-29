import { AnimatePresence } from "framer-motion";
import { useId } from "react";

import {
  type DatasetSearchMode,
  type ManualSearchOptions,
  type SmartDatasetSort,
} from "../datasetSearchOptions";

import { DatasetManualOptions } from "./DatasetManualOptions";
import { DatasetSortControl } from "./DatasetSortControl";

import { DropdownInput } from "@/components/ui/inputs";
import { useReducedMotionPreference } from "@/components/ui/motion/useReducedMotionPreference";

const modes = [
  { value: "smart", label: "هوشمند" },
  { value: "manual", label: "دستی" },
] as const;

export interface DatasetSearchOptionsPanelProps {
  mode: DatasetSearchMode;
  onModeChange: (mode: DatasetSearchMode) => void;
  manual: ManualSearchOptions;
  onManualChange: (manual: ManualSearchOptions) => void;
  smartSort: SmartDatasetSort;
  onSmartSortChange: (sort: SmartDatasetSort) => void;
  tags: string[];
}

export function DatasetSearchOptionsPanel({
  mode,
  onModeChange,
  manual,
  onManualChange,
  smartSort,
  onSmartSortChange,
  tags,
}: DatasetSearchOptionsPanelProps) {
  const id = useId();
  const reduceMotion = useReducedMotionPreference();

  return (
    <>
      <div className="dataset-sort dataset-options__method">
        <label htmlFor={`${id}-mode`}>روش جستجو</label>
        <DropdownInput
          aria-label="روش جستجو"
          dir="rtl"
          id={`${id}-mode`}
          options={modes}
          value={mode}
          onChange={(value) =>
            onModeChange(value === "manual" ? "manual" : "smart")
          }
        />
      </div>
      <AnimatePresence initial={false}>
        {mode === "manual" && (
          <DatasetManualOptions
            manual={manual}
            reduceMotion={reduceMotion}
            tags={tags}
            onManualChange={onManualChange}
          />
        )}
      </AnimatePresence>
      {mode === "smart" ? (
        <DatasetSortControl
          smart
          value={smartSort}
          onChange={onSmartSortChange}
        />
      ) : (
        <DatasetSortControl
          value={manual.sort}
          onChange={(sort) => onManualChange({ ...manual, sort })}
        />
      )}
    </>
  );
}
