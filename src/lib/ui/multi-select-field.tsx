import {
  Combobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
  ComboboxValue,
} from "@ui-sdk/react/combobox";
import { CheckIcon, XIcon } from "lucide-react";

export function MultiSelectField({
  label,
  placeholder,
  empty,
  removeLabel,
  options,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  placeholder: string;
  empty: string;
  removeLabel: (label: string) => string;
  options: { value: string; label: string }[];
  value: string[];
  onValueChange: (value: string[]) => void;
  disabled?: boolean;
}) {
  return (
    <Combobox
      multiple
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      itemToLabel={(id) => options.find((option) => option.value === id)?.label ?? id}
    >
      <div className="grid min-w-0 gap-2">
        <ComboboxLabel className="text-sm font-semibold">{label}</ComboboxLabel>
        <ComboboxChips className="flex min-w-0 flex-wrap items-center gap-2 rounded-sm border border-control bg-canvas p-2">
          <ComboboxValue>
            {({ labels }) =>
              value.map((id, index) => (
                <ComboboxChip
                  key={id}
                  value={id}
                  className="inline-flex min-w-0 items-center gap-2 rounded-sm bg-media px-2 text-sm text-ink"
                >
                  <span className="wrap-anywhere">{labels[index]}</span>
                  <ComboboxChipRemove
                    aria-label={removeLabel(labels[index] ?? id)}
                    className="grid size-11 shrink-0 place-items-center rounded-sm focus-visible:outline-2"
                  >
                    <XIcon aria-hidden="true" className="size-4" />
                  </ComboboxChipRemove>
                </ComboboxChip>
              ))
            }
          </ComboboxValue>
          <ComboboxInput
            placeholder={placeholder}
            className="min-h-11 min-w-0 flex-auto rounded-sm bg-canvas px-2 text-sm text-ink focus-visible:outline-2"
          />
        </ComboboxChips>
      </div>
      <ComboboxContent className="max-h-64 overflow-y-auto rounded-sm border border-control bg-canvas p-1 shadow-lg">
        <ComboboxEmpty className="px-3 py-2 text-sm text-muted">{empty}</ComboboxEmpty>
        <ComboboxList>
          {options.map((option) => (
            <ComboboxItem
              key={option.value}
              value={option.value}
              label={option.label}
              className="flex min-h-11 cursor-default items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm data-highlighted:bg-media"
            >
              <span className="wrap-anywhere">{option.label}</span>
              <ComboboxItemIndicator>
                <CheckIcon aria-hidden="true" className="size-4" />
              </ComboboxItemIndicator>
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
