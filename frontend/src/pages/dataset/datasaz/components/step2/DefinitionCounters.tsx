/*DefinitionCounters.tsx*/
import React from "react";
import { toPersianDigits } from "../../../utils/formatters";
import { scrollToCriteria } from "../../utils/scrollToCriteria";

interface DefinitionCountersProps {
  criteriaId: string;
  inclusionCount: number;
  exclusionCount: number;
  errorCount: number;
  onStartProcessing: () => void;
  isStarting: boolean;
  isSaving: boolean;
  processError: string;
}

export const DefinitionCounters: React.FC<DefinitionCountersProps> = ({
  criteriaId,
  inclusionCount,
  exclusionCount,
  errorCount,
  onStartProcessing,
  isStarting,
  isSaving,
  processError,
}) => {
  const jumpToPanel = (event: React.MouseEvent<HTMLButtonElement>) => {
    const id = event.currentTarget.getAttribute("aria-controls");
    const panel = id && document.getElementById(id);
    if (!panel) return;
    panel.focus({ preventScroll: true });
    scrollToCriteria(panel, "start");
  };

  return (
    <div className="s2-counters-bar">
      <button type="button" className="glass-transparent s2-counter-tab s2-counter-tab--inclusion" aria-controls={`${criteriaId}-inclusion`} onClick={jumpToPanel}>
        <span className="s2-counter-tab__value">{toPersianDigits(inclusionCount)}</span>
        <span className="s2-counter-tab__label">معیار ورود</span>
      </button>
      <button type="button" className="glass-transparent s2-counter-tab s2-counter-tab--exclusion" aria-controls={`${criteriaId}-exclusion`} onClick={jumpToPanel}>
        <span className="s2-counter-tab__value">{toPersianDigits(exclusionCount)}</span>
        <span className="s2-counter-tab__label">معیار خروج</span>
      </button>
      <div className="orange-glass s2-counter-tab s2-counter-tab--errors">
        <span className="s2-counter-tab__value">{toPersianDigits(errorCount)}</span>
        <span className="s2-counter-tab__label">خطا</span>
      </div>
      <button
        type="button"
        className="blue-glass s2-counter-tab s2-counter-tab--start"
        onClick={onStartProcessing}
        disabled={isStarting || isSaving}
        aria-busy={isStarting}
      >
        <span className="s2-counter-tab__label">{isStarting ? "در حال آماده‌سازی…" : "شروع پردازش"}</span>
      </button>
      {processError && <p className="s2-process-error" role="alert">{processError}</p>}
    </div>
  );
};
