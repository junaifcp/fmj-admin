// A subject or preheader field with a merge-tag menu and a character count
// (docs/email-marketing-ses 2.1, 2.3, 2.6; locked 27, 47). No MUI here: the wizard uses
// it too. Below the built-ins the menu lists the template's custom variables, then, where
// new ones may be made (the template editor), "Custom variable…".
import React, { useRef, useState } from "react";
import { Braces } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { CustomVariableDialog } from "./CustomVariableDialog";
import { CONTENT_MERGE_TAGS, CUSTOM_VARIABLE_HELP, customTagText, insertAtCursor, type CustomVariable } from "./mergeTags";

export function MergeTagPicker({
  onPick,
  label = "Insert merge tag",
  customVariables = [],
  allowCustom = false,
}: {
  onPick: (tag: string) => void;
  label?: string;
  /** The template's custom variables, each inserted with its first fallback. */
  customVariables?: CustomVariable[];
  /** Offer "Custom variable…" to make a new one. */
  allowCustom?: boolean;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  // Opened once the menu has closed, so the two layers never hold the page together.
  const openCustomRef = useRef(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" aria-label={label}>
            <Braces className="mr-1 h-3.5 w-3.5" /> Merge tag
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] max-w-[20rem] overflow-y-auto"
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (openCustomRef.current) {
              openCustomRef.current = false;
              setCustomOpen(true);
            }
          }}
        >
          <DropdownMenuLabel>Insert at the cursor</DropdownMenuLabel>
          {CONTENT_MERGE_TAGS.map((t) => (
            <DropdownMenuItem key={t.tag} onSelect={() => onPick(t.tag)} className="flex flex-col items-start">
              <span>{t.label}</span>
              <span className="font-mono text-xs text-muted-foreground">{t.tag}</span>
            </DropdownMenuItem>
          ))}
          {(customVariables.length > 0 || allowCustom) && <DropdownMenuSeparator />}
          {customVariables.length > 0 && (
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">This template's variables</DropdownMenuLabel>
          )}
          {customVariables.map((v) => {
            const tag = customTagText(v.name, v.fallback);
            return (
              <DropdownMenuItem
                key={v.name}
                onSelect={() => onPick(tag)}
                className="flex flex-col items-start"
                data-testid="merge-tag-variable"
              >
                <span className="max-w-full truncate">{v.name}</span>
                <span className="max-w-full truncate font-mono text-xs text-muted-foreground">{tag}</span>
              </DropdownMenuItem>
            );
          })}
          {allowCustom && (
            <DropdownMenuItem
              onSelect={() => {
                openCustomRef.current = true;
              }}
              className="flex flex-col items-start"
              data-testid="merge-tag-custom"
            >
              <span>Custom variable…</span>
              <span className="text-xs text-muted-foreground">{CUSTOM_VARIABLE_HELP}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {allowCustom && (
        <CustomVariableDialog
          open={customOpen}
          onOpenChange={setCustomOpen}
          existing={customVariables.map((v) => v.name)}
          onInsert={onPick}
        />
      )}
    </>
  );
}

export function MergeTagField({
  id,
  label,
  value,
  onChange,
  maxLength,
  placeholder,
  hint,
  required,
  disabled,
  customVariables,
  allowCustom,
  softLimit,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength: number;
  /** 2.9: past `at` characters the counter turns amber and `message` replaces the hint. */
  softLimit?: { at: number; message: string };
  placeholder?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  customVariables?: CustomVariable[];
  allowCustom?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const over = value.length > maxLength;
  const long = !over && !!softLimit && value.length > softLimit.at;

  const pick = (tag: string) => {
    const el = inputRef.current;
    const { next, caret } = insertAtCursor(el, value, tag);
    onChange(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {required && <span className="text-destructive"> *</span>}
        </Label>
        {!disabled && <MergeTagPicker onPick={pick} customVariables={customVariables} allowCustom={allowCustom} />}
      </div>
      <Input
        id={id}
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={over || undefined}
      />
      <div className="flex justify-between gap-2 text-xs">
        <span className={long ? "text-amber-700" : "text-muted-foreground"}>{long ? softLimit?.message : hint}</span>
        <span
          className={cn("tabular-nums", over ? "text-destructive" : long ? "text-amber-700" : "text-muted-foreground")}
          data-testid={`${id}-counter`}
          data-state={over ? "over" : long ? "long" : "ok"}
        >
          {value.length}/{maxLength}
        </span>
      </div>
    </div>
  );
}
