import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { ChevronDownIcon } from "lucide-react";
import type { ComponentProps } from "react";

const control =
  "min-h-11 w-full rounded-sm border border-control bg-canvas px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 disabled:text-disabled";
const fieldLabel = "text-sm font-semibold";

export function Form(props: ComponentProps<"form">) {
  return <form {...props} className="flex flex-col gap-4" />;
}

export function NumberField({
  label,
  ...props
}: Pick<
  ComponentProps<typeof Input>,
  "min" | "max" | "step" | "required" | "value" | "onValueChange" | "disabled"
> & {
  label: string;
}) {
  return (
    <Field className="grid gap-2">
      <FieldLabel className={fieldLabel}>{label}</FieldLabel>
      <Input {...props} type="number" className={control} />
    </Field>
  );
}

export function SelectField({
  label,
  options,
  value,
  disabled,
  onValueChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  disabled?: boolean;
  onValueChange: (value: string | null) => void;
}) {
  return (
    <Select items={options} value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectLabel className={fieldLabel}>{label}</SelectLabel>
      <SelectTrigger className={`${control} flex items-center justify-between gap-2 text-start`}>
        <SelectValue />
        <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0" />
      </SelectTrigger>
      <SelectContent className="max-h-64 overflow-y-auto rounded-sm border border-control bg-canvas p-1 shadow-lg">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="cursor-default rounded-sm px-3 py-2 text-sm data-highlighted:bg-media data-selected:font-semibold"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
