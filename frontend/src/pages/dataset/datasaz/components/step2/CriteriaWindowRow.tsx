import React, { useId, useRef } from "react";
import { TextInput, NumberInput, DropdownInput } from "../../../../../components/ui/inputs";
import { DeleteButton } from "@/components/ui/iconButtons";
import { CriteriaRequiredControl } from "./CriteriaRequiredControl";
import { ChevronIcon } from "./icons/Step2Icons";
import { CriteriaRuleSettings } from "./CriteriaRuleSettings";

const NUMERIC_OPERATORS = ["=", "<", ">", "<=", ">="];

export interface RowState {
  id: number;
  inputValue: string;
  numericOperator: string;
  isRequired: boolean;
}

interface CriteriaWindowRowProps {
  row: RowState;
  isEnum: boolean;
  isNumeric: boolean;
  values?: string[];
  value_min?: number;
  value_max?: number;
  onChange: (id: number, patch: Partial<RowState>) => void;
  showDelete?: boolean;
  onDelete?: (id: number) => void;
}

export const CriteriaWindowRow: React.FC<CriteriaWindowRowProps> = ({
  row,
  isEnum,
  isNumeric,
  values,
  value_min,
  value_max,
  onChange,
  showDelete = false,
  onDelete,
}) => {
  const valueId = useId();
  const operatorId = useId();
  const rowRef = useRef<HTMLDivElement>(null);
  const canDelete = showDelete && Boolean(onDelete);
  const changeRequired = (isRequired: boolean) => onChange(row.id, { isRequired });
  const deleteRule = () => {
    const element = rowRef.current;
    const adjacent = element?.nextElementSibling?.matches(".s2-criteria-window__row")
      ? element.nextElementSibling : element?.previousElementSibling;
    const nextControl = Array.from(adjacent?.querySelectorAll<HTMLElement>(
      ".s2-rule-settings__trigger, .s2-criteria-window__row-actions [role='switch']"
    ) ?? []).find((control) => control.getClientRects().length > 0);

    onDelete?.(row.id);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) nextControl?.focus({ preventScroll: true });
    });
  };

  const buildPlaceholder = () => {
    if (isNumeric && value_min != null && value_max != null)
      return `${value_min} – ${value_max}`;
    return "Enter value...";
  };

  return (
    <div ref={rowRef} className="s2-criteria-window__row">
      {isNumeric && (
        <div className="s2-criteria-window__operator" dir="ltr">
          <label className="s2-rule-label" htmlFor={operatorId} lang="en">Operator</label>
          <DropdownInput
            id={operatorId}
            value={row.numericOperator}
            options={NUMERIC_OPERATORS}
            onChange={(v) => onChange(row.id, { numericOperator: v })}
            panelClassName="s2-criteria-dropdown--operators"
            placeholder="Operator"
            chevronIcon={<ChevronIcon />}
            dir="ltr"
          />
        </div>
      )}
      <div className="s2-criteria-window__field">
        <label className="s2-rule-label" htmlFor={valueId} lang="en" dir="ltr">Value</label>
        <div className="s2-criteria-window__value-controls">
          {isEnum ? (
            <DropdownInput
              id={valueId}
              value={row.inputValue}
              options={values ?? []}
              onChange={(v) => onChange(row.id, { inputValue: v })}
              placeholder="Select value..."
              chevronIcon={<ChevronIcon />}
            />
          ) : isNumeric ? (
            <NumberInput
              id={valueId}
              value={row.inputValue}
              onChange={(v) => onChange(row.id, { inputValue: v })}
              placeholder={buildPlaceholder()}
              min={value_min}
              max={value_max}
              dir="ltr"
            />
          ) : (
            <TextInput
              id={valueId}
              value={row.inputValue}
              onChange={(v) => onChange(row.id, { inputValue: v })}
              placeholder={buildPlaceholder()}
            />
          )}
          <CriteriaRuleSettings
            checked={row.isRequired}
            onChange={changeRequired}
            onDelete={canDelete ? deleteRule : undefined}
          />
        </div>
      </div>
      <div className="s2-criteria-window__row-actions">
        <CriteriaRequiredControl checked={row.isRequired} onChange={changeRequired} />
        {canDelete && (
          <DeleteButton
            density="micro"
            aria-label="Delete rule"
            className="s2-criteria-icon"
            size="var(--s2-criteria-action-target)"
            onClick={deleteRule}
          />
        )}
      </div>
    </div>
  );
};
