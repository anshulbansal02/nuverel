import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { ChoiceGroup } from "../../lib/ui/choice-group";
import { CheckboxField, FieldRow, Form, FormSection, TextField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { MultiSelectField } from "../../lib/ui/multi-select-field";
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
  buyGet: { id: "coupons.form.buyGet", defaultMessage: "Buy X, get Y free" },
  buyQuantity: { id: "coupons.form.buyQuantity", defaultMessage: "Buy quantity" },
  getQuantity: { id: "coupons.form.getQuantity", defaultMessage: "Free quantity" },
  buyVariants: { id: "coupons.form.buyVariants", defaultMessage: "Qualifying variants" },
  getVariants: { id: "coupons.form.getVariants", defaultMessage: "Free item variants" },
  separateGroups: {
    id: "coupons.form.separateGroups",
    defaultMessage: "Choose a separate group for free items",
  },
  findVariants: { id: "coupons.form.findVariants", defaultMessage: "Find by product, size or SKU" },
  noVariants: { id: "coupons.form.noVariants", defaultMessage: "No matching variants." },
  invalidGroups: {
    id: "coupons.form.invalidGroups",
    defaultMessage: "Enter both quantities and select published variants for each group.",
  },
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
const variantLabel = defineMessage<{ name: string; colour: string; size: string; sku: string }>({
  id: "coupons.form.variant",
  defaultMessage: "{name} · {colour} · {size} · {sku}",
});
const removeVariant = defineMessage<{ variant: string }>({
  id: "coupons.form.removeVariant",
  defaultMessage: "Remove {variant}",
});

type SaveError = Exclude<Awaited<ReturnType<typeof createCoupon>>["status"], "saved"> | "error";

export function NewCouponPage({ result }: { result: Awaited<ReturnType<typeof loadCouponForm>> }) {
  const intl = useIntl();
  const [kind, setKind] = useState<CouponDraftInput["kind"]>("percentage");
  const [includesSale, setIncludesSale] = useState(false);
  const [buyVariants, setBuyVariants] = useState<string[]>([]);
  const [getVariants, setGetVariants] = useState<string[]>([]);
  const [separateGroups, setSeparateGroups] = useState(false);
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
          buyQuantity: read("buyQuantity"),
          getQuantity: read("getQuantity"),
          buyVariants,
          getVariants,
          separateGroups,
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
  const buyGet = kind === "buy_get";
  const variantOptions =
    buyGet && result.status === "ready"
      ? result.variants.map((variant) => ({
          value: variant.id,
          label: intl.formatMessage(variantLabel, variant),
        }))
      : [];
  const pickerProps = {
    options: variantOptions,
    placeholder: msg("findVariants"),
    empty: msg("noVariants"),
    removeLabel: (variant: string) => intl.formatMessage(removeVariant, { variant }),
    disabled: pending,
  };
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
                onValueChange={(value) =>
                  setKind(value === "fixed" || value === "buy_get" ? value : "percentage")
                }
                options={[
                  { label: msg("percentage"), value: "percentage", disabled: false },
                  { label: msg("fixed"), value: "fixed", disabled: false },
                  { label: msg("buyGet"), value: "buy_get", disabled: false },
                ]}
              />
              {buyGet ? (
                <>
                  <FieldRow>
                    <TextField
                      name="buyQuantity"
                      label={msg("buyQuantity")}
                      inputMode="numeric"
                      pattern={couponLimitPattern}
                      maxLength={9}
                      required
                    />
                    <TextField
                      name="getQuantity"
                      label={msg("getQuantity")}
                      inputMode="numeric"
                      pattern={couponLimitPattern}
                      maxLength={9}
                      required
                    />
                  </FieldRow>
                  <MultiSelectField
                    {...pickerProps}
                    label={msg("buyVariants")}
                    value={buyVariants}
                    onValueChange={setBuyVariants}
                  />
                  <CheckboxField
                    label={msg("separateGroups")}
                    checked={separateGroups}
                    onCheckedChange={setSeparateGroups}
                    disabled={pending}
                  />
                  {separateGroups ? (
                    <MultiSelectField
                      {...pickerProps}
                      label={msg("getVariants")}
                      value={getVariants}
                      onValueChange={setGetVariants}
                    />
                  ) : null}
                </>
              ) : (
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
              )}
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
