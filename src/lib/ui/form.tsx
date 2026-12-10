import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@ui-sdk/react/field";
import { FileInput, FileInputTrigger } from "@ui-sdk/react/file-input";
import { Input } from "@ui-sdk/react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Textarea } from "@ui-sdk/react/textarea";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { buttonVariants } from "./button";

const control =
  "min-h-11 w-full rounded-sm border border-control bg-canvas px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 disabled:text-disabled";
const fieldLabel = "text-sm font-semibold";

export function FileField({
  label,
  file,
  accept,
  maxSize,
  disabled,
  onFileChange,
  onReject,
}: {
  label: string;
  file: File | null;
  accept: string;
  maxSize: number;
  disabled?: boolean;
  onFileChange: (file: File | null) => void;
  onReject: () => void;
}) {
  return (
    <FileInput
      accept={accept}
      maxSize={maxSize}
      disabled={disabled}
      value={file ? [file] : []}
      onValueChange={([selected]) => onFileChange(selected ?? null)}
      onReject={onReject}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <FileInputTrigger className={buttonVariants({ variant: "outline" })}>
          {label}
        </FileInputTrigger>
        {file ? <span className="min-w-0 break-all text-sm text-muted">{file.name}</span> : null}
      </div>
    </FileInput>
  );
}

export function CheckboxField({
  label,
  checked,
  disabled,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
      <Checkbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        className="grid size-5 shrink-0 place-items-center rounded-sm border border-control bg-canvas text-ink data-checked:border-selected data-checked:bg-selected data-checked:text-on-selected focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <CheckboxIndicator>
          <CheckIcon aria-hidden="true" className="size-4" />
        </CheckboxIndicator>
      </Checkbox>
      {label}
    </label>
  );
}

export function Form(props: Omit<ComponentProps<"form">, "className" | "style">) {
  return <form {...props} className="flex flex-col gap-4" />;
}

export function FormSection({
  legend,
  disabled,
  children,
}: {
  legend: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <FieldSet disabled={disabled} className="min-w-0 rounded-sm border border-line p-4 sm:p-5">
      <FieldLegend className="px-1 text-base font-semibold">{legend}</FieldLegend>
      <div className="grid gap-4">{children}</div>
    </FieldSet>
  );
}

export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-flow-col sm:auto-cols-fr">{children}</div>;
}

export function TextField({
  label,
  description,
  ...props
}: Pick<
  ComponentProps<typeof Input>,
  | "name"
  | "type"
  | "required"
  | "maxLength"
  | "pattern"
  | "inputMode"
  | "autoComplete"
  | "autoCapitalize"
  | "readOnly"
  | "defaultValue"
  | "onValueChange"
> & { label: string; description?: string }) {
  return (
    <Field className="grid min-w-0 gap-2">
      <FieldLabel className={fieldLabel}>{label}</FieldLabel>
      <Input {...props} className={control} />
      {description ? (
        <FieldDescription className="text-sm text-muted">{description}</FieldDescription>
      ) : null}
    </Field>
  );
}

export function TextAreaField({
  label,
  ...props
}: Pick<
  ComponentProps<typeof Textarea>,
  "name" | "rows" | "maxLength" | "required" | "defaultValue"
> & { label: string }) {
  return (
    <Field className="grid gap-2">
      <FieldLabel className={fieldLabel}>{label}</FieldLabel>
      <Textarea {...props} className={`${control} resize-y py-2`} />
    </Field>
  );
}

export function NumberField({
  label,
  description,
  ...props
}: Pick<
  ComponentProps<typeof Input>,
  | "name"
  | "min"
  | "max"
  | "step"
  | "required"
  | "defaultValue"
  | "value"
  | "onValueChange"
  | "disabled"
> & {
  label: string;
  description?: string;
}) {
  return (
    <Field className="grid gap-2">
      <FieldLabel className={fieldLabel}>{label}</FieldLabel>
      <Input {...props} type="number" className={control} />
      {description ? (
        <FieldDescription className="text-sm text-muted">{description}</FieldDescription>
      ) : null}
    </Field>
  );
}

export function SelectField({
  label,
  options,
  value,
  disabled,
  placeholder,
  onValueChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string | null;
  disabled?: boolean;
  placeholder?: string;
  onValueChange: (value: string | null) => void;
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      placeholder={placeholder}
    >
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
