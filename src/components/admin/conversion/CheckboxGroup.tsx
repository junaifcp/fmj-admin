// src/components/admin/conversion/CheckboxGroup.tsx
// Admin Matching & conversion 3.2: a short checkbox list (job status). The caller decides
// what a tick does (toggleStatus keeps the last one ticked); a box that can't be unticked
// is disabled, so it reads as required.
import { Checkbox } from "@/components/ui/checkbox";

export function CheckboxGroup<T extends string>({
  idPrefix,
  options,
  selected,
  onToggle,
  locked,
}: {
  idPrefix: string;
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onToggle: (value: T, on: boolean) => void;
  /** Values that can't be unticked now (the last ticked status). */
  locked?: readonly T[];
}) {
  return (
    <div className="space-y-2">
      {options.map((o) => {
        const id = `${idPrefix}-${o.value}`;
        const checked = selected.includes(o.value);
        const disabled = checked && !!locked?.includes(o.value);
        return (
          <div key={o.value} className="flex items-center gap-2">
            <Checkbox
              id={id}
              checked={checked}
              disabled={disabled}
              onCheckedChange={(c) => onToggle(o.value, c === true)}
            />
            <label htmlFor={id} className="cursor-pointer text-sm peer-disabled:cursor-not-allowed">
              {o.label}
            </label>
          </div>
        );
      })}
    </div>
  );
}
