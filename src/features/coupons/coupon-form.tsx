import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { ChoiceGroup } from "../../lib/ui/choice-group";
import { CheckboxField, FieldRow, Form, FormSection, TextField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { couponCodeMaxLength } from "./coupon-code";
import { couponAmountPattern, couponLimitPattern, type CouponDraftInput } from "./coupon-draft";
import { couponMessages } from "./messages";
import { createCoupon, type loadCouponForm } from "./staff-coupons";

const messages = defineMessages({
  offer: { id: "coupons.form.offer", defaultMessage: "Offer" },
  code: { id: "coupons.form.code", defaultMessage: "Coupon code" },
  codeHelp: { id: "coupons.form.codeHelp", defaultMessage: "Use letters, numbers and hyphens." },
  kind: { id: "coupons.form.kind", defaultMessage: "Discount type" },
  percentage: { id: "coupons.form.percentage", defaultMessage: "Percentage" },
  fixed: { id: "coupons.form.fixed", defaultMessage: "Fixed amount" },
  percentValue: { id: "coupons.form.percentValue", defaultMessage: "Discount (%)" },
  fixedValue: { id: "coupons.form.fixedValue", defaultMessage: "Discount (₹)" },
  maxDiscount: { id: "coupons.form.maxDiscount", defaultMessage: "Maximum discount (₹)" },
  minSubtotal: { id: "coupons.form.minSubtotal", defaultMessage: "Minimum spend (₹, optional)" },
  schedule: { id: "coupons.form.schedule", defaultMessage: "Schedule and limits" },
  dates: {
    id: "coupons.form.dates",
    defaultMessage:
      "Dates use India time. Leave the start blank to activate the coupon immediately. The end date includes that full day.",
  },
  noLimits: {
    id: "coupons.form.noLimits",
    defaultMessage: "Leave a limit blank for unlimited uses.",
  },
  redemptionLimit: { id: "coupons.form.redemptionLimit", defaultMessage: "Total redemption limit" },
  saving: { id: "coupons.form.saving", defaultMessage: "Creating coupon…" },
  invalid: {
    id: "coupons.form.invalid",
    defaultMessage: "Check the code, amounts and limits and try again.",
  },
  invalidDates: {
    id: "coupons.form.invalidDates",
    defaultMessage:
      "Choose an end date that includes or follows the start and hasn't already passed.",
  },
  invalidPercentage: {
    id: "coupons.form.invalidPercentage",
    defaultMessage: "Enter a percentage up to 100 and a maximum discount above ₹0.",
  },
  duplicate: { id: "coupons.form.duplicate", defaultMessage: "That coupon code already exists." },
  error: {
    id: "coupons.form.error",
    defaultMessage: "Couldn’t confirm the save. Check Coupons before retrying.",
  },
});

const savedMessage = defineMessage<{ code: string }>({
  id: "coupons.form.saved",
  defaultMessage: "Coupon {code} created.",
});

type SaveError = Exclude<Awaited<ReturnType<typeof createCoupon>>["status"], "saved"> | "error";

export function NewCouponPage({ result }: { result: Awaited<ReturnType<typeof loadCouponForm>> }) {
  const intl = useIntl();
  const [kind, setKind] = useState<CouponDraftInput["kind"]>("percentage");
  const [includesSale, setIncludesSale] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<SaveError>();
  const [saved, setSaved] = useState<string>();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || saved) return;
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "");
    setFeedback(undefined);
    setPending(true);
    try {
      const result = await createCoupon({
        data: {
          code: read("code"),
          kind,
          value: read("value"),
          maxDiscount: read("maxDiscount"),
          minSubtotal: read("minSubtotal"),
          startDate: read("startDate"),
          endDate: read("endDate"),
          redemptionLimit: read("redemptionLimit"),
          phoneLimit: read("phoneLimit"),
          includesSale,
        },
      });
      if (result.status === "saved") setSaved(result.code);
      else setFeedback(result.status);
    } catch {
      setFeedback("error");
    } finally {
      setPending(false);
    }
  }

  const feedbackText =
    feedback === "forbidden" || feedback === "unavailable"
      ? intl.formatMessage(couponMessages[feedback])
      : feedback
        ? msg(feedback)
        : undefined;
  const percentage = kind === "percentage";
  return (
    <Page>
      <Stack>
        <PageTitle>{intl.formatMessage(couponMessages.create)}</PageTitle>
        {result.status !== "forbidden" ? (
          <div>
            <Link to="/admin/coupons" search={{}}>
              {intl.formatMessage(couponMessages.title)}
            </Link>
          </div>
        ) : null}
        {result.status !== "ready" ? (
          <Text>{intl.formatMessage(couponMessages[result.status])}</Text>
        ) : saved ? (
          <output>{intl.formatMessage(savedMessage, { code: saved })}</output>
        ) : (
          <Form onSubmit={submit}>
            <FormSection legend={msg("offer")} disabled={pending}>
              <TextField
                name="code"
                label={msg("code")}
                description={msg("codeHelp")}
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={couponCodeMaxLength}
                required
              />
              <ChoiceGroup
                label={msg("kind")}
                value={kind}
                disabled={pending}
                onValueChange={(value) => setKind(value === "fixed" ? "fixed" : "percentage")}
                options={[
                  { label: msg("percentage"), value: "percentage", disabled: false },
                  { label: msg("fixed"), value: "fixed", disabled: false },
                ]}
              />
              <FieldRow>
                <TextField
                  key={kind}
                  name="value"
                  label={msg(percentage ? "percentValue" : "fixedValue")}
                  inputMode="decimal"
                  pattern={couponAmountPattern}
                  maxLength={12}
                  required
                />
                {percentage ? (
                  <TextField
                    name="maxDiscount"
                    label={msg("maxDiscount")}
                    inputMode="decimal"
                    pattern={couponAmountPattern}
                    maxLength={12}
                    required
                  />
                ) : null}
              </FieldRow>
              <TextField
                name="minSubtotal"
                label={msg("minSubtotal")}
                inputMode="decimal"
                pattern={couponAmountPattern}
                maxLength={12}
              />
              <CheckboxField
                label={intl.formatMessage(couponMessages.includesSale)}
                checked={includesSale}
                onCheckedChange={setIncludesSale}
                disabled={pending}
              />
            </FormSection>
            <FormSection legend={msg("schedule")} disabled={pending}>
              <Text variant="detail">{msg("dates")}</Text>
              <FieldRow>
                <TextField
                  name="startDate"
                  type="date"
                  label={intl.formatMessage(couponMessages.startsAt)}
                />
                <TextField
                  name="endDate"
                  type="date"
                  label={intl.formatMessage(couponMessages.endsAt)}
                />
              </FieldRow>
              <Text variant="detail">{msg("noLimits")}</Text>
              <FieldRow>
                <TextField
                  name="redemptionLimit"
                  label={msg("redemptionLimit")}
                  inputMode="numeric"
                  pattern={couponLimitPattern}
                  maxLength={9}
                />
                <TextField
                  name="phoneLimit"
                  label={intl.formatMessage(couponMessages.phoneLimit)}
                  inputMode="numeric"
                  pattern={couponLimitPattern}
                  maxLength={9}
                />
              </FieldRow>
            </FormSection>
            <output>{pending ? msg("saving") : feedbackText}</output>
            <div>
              <Button type="submit" disabled={pending}>
                {intl.formatMessage(couponMessages.create)}
              </Button>
            </div>
          </Form>
        )}
      </Stack>
    </Page>
  );
}
