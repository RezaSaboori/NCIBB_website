import { GlassSwitch } from "@/components/ui/inputs";

export function CriteriaRequiredControl({ checked, onChange }: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <GlassSwitch
      className="s2-criteria-required-control"
      checked={checked}
      color="red"
      label="Required"
      onChange={(event) => onChange(event.currentTarget.checked)}
    />
  );
}
