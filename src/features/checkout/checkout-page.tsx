import { Turnstile } from "@marsidev/react-turnstile";
import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { FieldRow, Form, TextField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { useBag } from "../bag/bag-state";
import { deliveryPinPattern } from "../delivery/delivery-quote";
import {
  checkoutPath,
  checkoutPhonePattern,
  checkoutVerificationAction,
  type CheckoutAddress,
  type CheckoutRequest,
  type CheckoutResult,
  type CheckoutReview,
} from "./checkout";

const messages = defineMessages({
  checkout: { id: "checkout.heading", defaultMessage: "Checkout" },
  placed: { id: "checkout.placed", defaultMessage: "Order placed" },
  unavailable: {
    id: "checkout.unavailable",
    defaultMessage: "We couldn’t check out right now. Please try again.",
  },
  retryNeeded: {
    id: "checkout.retryNeeded",
    defaultMessage: "We couldn’t confirm your order. Try again to check its status.",
  },
  deliveryUnavailable: {
    id: "checkout.deliveryUnavailable",
    defaultMessage: "Cash on delivery isn’t available for this PIN code.",
  },
  invalid: {
    id: "checkout.invalid",
    defaultMessage: "Check your phone number, delivery information and bag.",
  },
  keyConflict: {
    id: "checkout.keyConflict",
    defaultMessage: "This checkout has changed. Review your order again.",
  },
  rateLimited: { id: "checkout.rateLimited", defaultMessage: "Wait a minute and try again." },
  changed: {
    id: "checkout.changed",
    defaultMessage: "Your order has changed. Review it before placing your order.",
  },
  challengeRequired: {
    id: "checkout.challengeRequired",
    defaultMessage: "Complete the security check and try placing your order again.",
  },
  empty: { id: "checkout.empty", defaultMessage: "Your bag is empty." },
  loading: { id: "checkout.loading", defaultMessage: "Loading your bag…" },
  back: { id: "checkout.back", defaultMessage: "Back to bag" },
  continue: { id: "checkout.continue", defaultMessage: "Continue shopping" },
  name: { id: "checkout.name", defaultMessage: "Full name" },
  phone: { id: "checkout.phone", defaultMessage: "Mobile number" },
  address: { id: "checkout.address", defaultMessage: "House number, street and area" },
  city: { id: "checkout.city", defaultMessage: "City" },
  region: { id: "checkout.region", defaultMessage: "State or union territory" },
  pin: { id: "checkout.pin", defaultMessage: "PIN code" },
  review: { id: "checkout.review", defaultMessage: "Review order" },
  edit: { id: "checkout.edit", defaultMessage: "Edit delivery address" },
  place: { id: "checkout.place", defaultMessage: "Place order" },
  retry: { id: "checkout.retry", defaultMessage: "Check order status" },
  reviewing: { id: "checkout.reviewing", defaultMessage: "Checking your order…" },
  placing: { id: "checkout.placing", defaultMessage: "Confirming your order…" },
  payment: { id: "checkout.payment", defaultMessage: "Cash on delivery" },
});
const unavailableItems = defineMessage<{ items: string }>({
  id: "checkout.itemsUnavailable",
  defaultMessage: "The requested quantity is unavailable for {items}. Review your bag.",
});
const referenceText = defineMessage<{ reference: string }>({
  id: "checkout.reference",
  defaultMessage: "Order reference {reference}",
});
const dueText = defineMessage<{ amount: string }>({
  id: "checkout.due",
  defaultMessage: "Due on delivery {amount}",
});
const subtotalText = defineMessage<{ amount: string }>({
  id: "checkout.subtotal",
  defaultMessage: "Subtotal {amount}",
});
const shippingText = defineMessage<{ amount: string }>({
  id: "checkout.shipping",
  defaultMessage: "Shipping {amount}",
});
const lineText = defineMessage<{
  name: string;
  colour: string;
  size: string;
  quantity: number;
  price: string;
}>({
  id: "checkout.line",
  defaultMessage: "{name} · {colour} · {size} · Qty {quantity} · {price}",
});

type Submission = Extract<CheckoutRequest, { action: "place" }>;

function focusConfirmation(output: HTMLOutputElement | null) {
  output?.focus();
}

export function CheckoutPage({ siteKey }: { siteKey: string | null }) {
  const intl = useIntl();
  const router = useRouter();
  const bag = useBag();
  const [review, setReview] = useState<CheckoutReview>();
  const [locked, setLocked] = useState<Submission>();
  const [placed, setPlaced] = useState<Extract<CheckoutResult, { status: "placed" }>>();
  const [feedback, setFeedback] = useState("");
  const [pending, setPending] = useState(false);
  const [verificationToken, setVerificationToken] = useState<string>();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);
  const money = (paise: number) =>
    intl.formatNumber(paise / 100, {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const read = (field: keyof CheckoutAddress) => String(data.get(field) ?? "");
    const address = {
      name: read("name"),
      phone: read("phone"),
      line: read("line"),
      city: read("city"),
      region: read("region"),
      pin: read("pin"),
    };
    const items = bag.lines.map(({ size, quantity }) => ({ id: size.id, quantity }));
    const request: CheckoutRequest =
      locked ??
      (review && verificationToken
        ? {
            action: "place",
            items,
            address,
            quote: review.quote,
            key: crypto.randomUUID(),
            verificationToken,
          }
        : { action: "review", items, pin: address.pin });
    if (review && request.action === "review") {
      setFeedback(msg("challengeRequired"));
      return;
    }
    const placing = request.action === "place";
    if (placing) {
      setVerificationToken(undefined);
      setLocked(request);
    }
    setPending(true);
    setFeedback(msg(placing ? "placing" : "reviewing"));

    try {
      const response = await fetch(checkoutPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const result = (await response.json()) as CheckoutResult;
      if (result.status === "placed") {
        setPlaced(result);
        bag.removePurchased(request.items);
        void router.invalidate();
        return;
      }
      if (result.status !== "unavailable" && result.status !== "rateLimited") setLocked(undefined);
      if (result.status === "reviewed") {
        setReview(result);
        setFeedback(placing ? msg("changed") : "");
      } else if (result.status === "itemsUnavailable") {
        setReview(undefined);
        const names = bag.lines
          .filter(({ size }) => result.items.includes(size.id))
          .map(({ product, colour, size }) => `${product.name} · ${colour.label} · ${size.label}`);
        setFeedback(
          intl.formatMessage(unavailableItems, {
            items: intl.formatList(names.length ? names : ["an item in your bag"]),
          }),
        );
      } else {
        if (
          result.status !== "unavailable" &&
          result.status !== "rateLimited" &&
          result.status !== "challengeRequired"
        )
          setReview(undefined);
        setFeedback(
          msg(placing && result.status === "unavailable" ? "retryNeeded" : result.status),
        );
      }
    } catch {
      setFeedback(msg(placing ? "retryNeeded" : "unavailable"));
    } finally {
      setPending(false);
    }
  }

  const readOnly = pending || Boolean(review || locked);
  return (
    <Page>
      <Stack>
        <PageTitle>{msg(placed ? "placed" : "checkout")}</PageTitle>
        {placed ? (
          <>
            <output ref={focusConfirmation} tabIndex={-1}>
              {intl.formatMessage(referenceText, { reference: placed.reference })}
            </output>
            <Text>{intl.formatMessage(dueText, { amount: money(placed.due) })}</Text>
            <Link to="/">{msg("continue")}</Link>
          </>
        ) : (
          <>
            <Link to="/bag">{msg("back")}</Link>
            {siteKey && (bag.lines.length > 0 || locked) ? (
              <Form onSubmit={submit}>
                <TextField
                  name="name"
                  label={msg("name")}
                  autoComplete="shipping name"
                  required
                  maxLength={100}
                  readOnly={readOnly}
                />
                <TextField
                  name="phone"
                  label={msg("phone")}
                  autoComplete="shipping tel"
                  inputMode="tel"
                  pattern={checkoutPhonePattern.source}
                  required
                  maxLength={14}
                  readOnly={readOnly}
                />
                <TextField
                  name="line"
                  label={msg("address")}
                  autoComplete="shipping address-line1"
                  required
                  maxLength={240}
                  readOnly={readOnly}
                />
                <FieldRow>
                  <TextField
                    name="city"
                    label={msg("city")}
                    autoComplete="shipping address-level2"
                    required
                    maxLength={100}
                    readOnly={readOnly}
                  />
                  <TextField
                    name="region"
                    label={msg("region")}
                    autoComplete="shipping address-level1"
                    required
                    maxLength={100}
                    readOnly={readOnly}
                  />
                </FieldRow>
                <TextField
                  name="pin"
                  label={msg("pin")}
                  autoComplete="shipping postal-code"
                  inputMode="numeric"
                  required
                  pattern={deliveryPinPattern.source}
                  maxLength={6}
                  readOnly={readOnly}
                />
                {review ? (
                  <Stack>
                    <ul>
                      {review.items.map((item) => (
                        <li key={item.id}>
                          <Text>
                            {intl.formatMessage(lineText, {
                              ...item,
                              price: money(item.price * item.quantity),
                            })}
                          </Text>
                        </li>
                      ))}
                    </ul>
                    <Text>
                      {intl.formatMessage(subtotalText, { amount: money(review.subtotal) })}
                    </Text>
                    <Text>
                      {intl.formatMessage(shippingText, { amount: money(review.shipping) })}
                    </Text>
                    <Text>{msg("payment")}</Text>
                    <Text variant="strong">
                      {intl.formatMessage(dueText, {
                        amount: money(review.subtotal + review.shipping),
                      })}
                    </Text>
                  </Stack>
                ) : null}
                {review && !locked ? (
                  <Turnstile
                    siteKey={siteKey}
                    options={{
                      action: checkoutVerificationAction,
                      appearance: "interaction-only",
                      size: "compact",
                    }}
                    onSuccess={setVerificationToken}
                    onExpire={() => setVerificationToken(undefined)}
                    onError={() => setVerificationToken(undefined)}
                  />
                ) : null}
                <output>{feedback}</output>
                <Inline>
                  {review && !locked && !pending ? (
                    <Button
                      type="button"
                      variant="quiet"
                      onClick={() => {
                        setReview(undefined);
                        setFeedback("");
                        setVerificationToken(undefined);
                      }}
                    >
                      {msg("edit")}
                    </Button>
                  ) : null}
                  <Button type="submit" disabled={pending}>
                    {msg(locked ? "retry" : review ? "place" : "review")}
                  </Button>
                </Inline>
              </Form>
            ) : (
              <Text>{msg(!siteKey ? "unavailable" : bag.ready ? "empty" : "loading")}</Text>
            )}
          </>
        )}
      </Stack>
    </Page>
  );
}
