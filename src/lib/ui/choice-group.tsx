import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
import { Radio, RadioGroup } from "@ui-sdk/react/radio";

export function ChoiceGroup({
  label,
  options,
  disabledLabel,
  note,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  options: readonly { label: string; value?: string; disabled: boolean }[];
  disabledLabel?: string;
  note?: string;
  value?: string | null;
  onValueChange?: (value: string | null) => void;
  disabled?: boolean;
}) {
  return (
    <Field className="flex min-w-0 flex-col gap-3 border-t border-line pt-5">
      <FieldLabel className="text-sm font-semibold">{label}</FieldLabel>
      <RadioGroup
        className="flex flex-wrap gap-2"
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
      >
        {options.map((option) => (
          <Radio
            key={option.value ?? option.label}
            value={option.value ?? option.label}
            disabled={option.disabled}
            className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-sm border border-control px-4 text-sm font-medium enabled:hover:border-selected focus-visible:outline-2 focus-visible:outline-offset-2 data-checked:border-selected data-checked:bg-selected data-checked:text-on-selected data-disabled:cursor-not-allowed data-disabled:border-line data-disabled:text-disabled data-disabled:line-through"
          >
            {option.label}
            {option.disabled && disabledLabel ? (
              <span className="sr-only"> ({disabledLabel})</span>
            ) : null}
          </Radio>
        ))}
      </RadioGroup>
      {note ? <FieldDescription className="text-sm text-subtle">{note}</FieldDescription> : null}
    </Field>
  );
}
