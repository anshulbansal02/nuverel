import { Field, FieldLabel } from "@ui-sdk/react/field";
import { OTPInput, OTPInputGroup, OTPInputSlot } from "@ui-sdk/react/otp-input";

export function CodeField({
  label,
  length,
  disabled,
}: {
  label: string;
  length: number;
  disabled?: boolean;
}) {
  return (
    <Field className="grid gap-2">
      <FieldLabel className="text-sm font-semibold">{label}</FieldLabel>
      <OTPInput name="code" maxLength={length} required disabled={disabled} className="w-fit">
        <OTPInputGroup className="flex gap-1.5">
          {Array.from({ length }, (_, index) => (
            <OTPInputSlot
              key={index}
              index={index}
              className="grid size-10 place-items-center rounded-sm border border-control bg-canvas text-ink data-active:outline-2 data-active:outline-offset-2"
            />
          ))}
        </OTPInputGroup>
      </OTPInput>
    </Field>
  );
}
