import { Turnstile } from "@marsidev/react-turnstile";
import { useRouter } from "@tanstack/react-router";
import { createClientOnlyFn } from "@tanstack/react-start";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { ChoiceGroup } from "../../lib/ui/choice-group";
import { FieldRow, Form, TextField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { useBag } from "../bag/bag-state";
import { couponCodeMaxLength } from "../coupons/coupon-code";
import { deliveryPinPattern } from "../delivery/delivery-quote";
import {
  checkoutPath,
  checkoutPhonePattern,
  checkoutResume,
  checkoutVerificationAction,
  type CheckoutAddress,
  type CheckoutItem,
  type CheckoutMethod,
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
  recover: {
    id: "checkout.recover",
    defaultMessage: "Check whether your order went through before placing another.",
  },
  orderNotFound: {
    id: "checkout.orderNotFound",
    defaultMessage: "We haven’t found your order yet. You can continue checkout here.",
  },
  deliveryUnavailable: {
    id: "checkout.deliveryUnavailable",
    defaultMessage: "We don’t deliver to this PIN code yet.",
  },
  codUnavailable: {
    id: "checkout.codUnavailable",
    defaultMessage: "Cash on delivery isn’t available for this PIN code.",
  },
  paymentMinimum: {
    id: "checkout.paymentMinimum",
    defaultMessage:
      "The order total is too low for online payment. Choose cash on delivery if available.",
  },
  freeShipping: { id: "checkout.freeShipping", defaultMessage: "Free delivery" },
  invalid: {
    id: "checkout.invalid",
    defaultMessage: "Check your phone number, delivery information and bag.",
  },
  keyConflict: {
    id: "checkout.keyConflict",
    defaultMessage: "An order may already exist. Check its status to continue.",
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
  email: { id: "checkout.email", defaultMessage: "Email (optional)" },
  saveOrder: { id: "checkout.saveOrder", defaultMessage: "Save this order" },
  address: { id: "checkout.address", defaultMessage: "House number, street and area" },
  city: { id: "checkout.city", defaultMessage: "City" },
  region: { id: "checkout.region", defaultMessage: "State or union territory" },
  pin: { id: "checkout.pin", defaultMessage: "PIN code" },
  review: { id: "checkout.review", defaultMessage: "Review order" },
  edit: { id: "checkout.edit", defaultMessage: "Edit checkout" },
  coupon: { id: "checkout.coupon", defaultMessage: "Coupon code (optional)" },
  couponUnavailable: {
    id: "checkout.couponUnavailable",
    defaultMessage:
      "This coupon can’t be used for your order. Check the code or remove it to continue.",
  },
  place: { id: "checkout.place", defaultMessage: "Place order" },
  retry: { id: "checkout.retry", defaultMessage: "Check order status" },
  reviewing: { id: "checkout.reviewing", defaultMessage: "Checking your order…" },
  placing: { id: "checkout.placing", defaultMessage: "Confirming your order…" },
  payment: { id: "checkout.payment", defaultMessage: "Cash on delivery" },
  paymentMethod: { id: "checkout.paymentMethod", defaultMessage: "Payment method" },
  prepaid: { id: "checkout.prepaid", defaultMessage: "Pay online" },
  openPayment: { id: "checkout.openPayment", defaultMessage: "Pay with Razorpay" },
  hostedPayment: {
    id: "checkout.hostedPayment",
    defaultMessage: "Razorpay securely handles your payment details.",
  },
  continueToPayment: { id: "checkout.continueToPayment", defaultMessage: "Continue to payment" },
  paymentPending: {
    id: "checkout.paymentPending",
    defaultMessage: "Your payment is pending. Check its status before trying again.",
  },
  paymentExpired: {
    id: "checkout.paymentExpired",
    defaultMessage: "The stock hold expired. Return to your bag to place a new order.",
  },
  paymentUnavailable: {
    id: "checkout.paymentUnavailable",
    defaultMessage: "We couldn’t check the payment. Try checking its status again.",
  },
});

export const checkoutTitle = messages.checkout;
const unavailableItems = defineMessage<{ items: string }>({
  id: "checkout.itemsUnavailable",
  defaultMessage: "The requested quantity is unavailable for {items}. Review your bag.",
});
const referenceText = defineMessage<{ reference: string }>({
  id: "checkout.reference",
  defaultMessage: "Order reference {reference}",
});
const paymentReviewText = defineMessage<{ reference: string }>({
  id: "checkout.paymentReview",
  defaultMessage:
    "Your payment needs review. Contact support with order reference {reference} before paying again.",
});
const dueText = defineMessage<{ amount: string }>({
  id: "checkout.due",
  defaultMessage: "Due on delivery {amount}",
});
const paidText = defineMessage<{ amount: string }>({
  id: "checkout.paid",
  defaultMessage: "Paid {amount}",
});
const payText = defineMessage<{ amount: string }>({
  id: "checkout.totalToPay",
  defaultMessage: "Total to pay {amount}",
});
const subtotalText = defineMessage<{ amount: string }>({
  id: "checkout.subtotal",
  defaultMessage: "Subtotal {amount}",
});
const shippingText = defineMessage<{ amount: string }>({
  id: "checkout.shipping",
  defaultMessage: "Shipping {amount}",
});
const couponSavingsText = defineMessage<{ code: string; amount: string }>({
  id: "checkout.couponSavings",
  defaultMessage: "Coupon {code}: −{amount}",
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
const freeItemsText = defineMessage<{ quantity: number }>({
  id: "checkout.freeItems",
  defaultMessage: "{quantity, plural, one {# free item} other {# free items}}",
});

type ReadyPayment = Extract<CheckoutResult, { status: "paymentReady" }>;
const openRazorpayCheckout = createClientOnlyFn(async (session: ReadyPayment) => {
  const checkout = await import("./razorpay-checkout.client");
  return checkout.openRazorpayCheckout(session);
});
const resumeStorageKey = "nuverel:prepaid-checkout:v1";
const resumeChanged = "nuverel:prepaid-checkout:change";

function readStoredAttempt() {
  try {
    return sessionStorage.getItem(resumeStorageKey);
  } catch {
    return null;
  }
}

function subscribeStoredAttempt(listener: () => void) {
  window.addEventListener(resumeChanged, listener);
  return () => window.removeEventListener(resumeChanged, listener);
}

function decodeStoredKey(snapshot: string | null) {
  try {
    const result = checkoutResume.safeParse(JSON.parse(snapshot ?? "null"));
    return result.success ? result.data.key : undefined;
  } catch {
    return undefined;
  }
}

function storeCheckoutKey(key?: string) {
  try {
    if (key) sessionStorage.setItem(resumeStorageKey, JSON.stringify({ key }));
    else sessionStorage.removeItem(resumeStorageKey);
  } catch {
    // Recovery is limited to this page if session storage is blocked.
  }
  window.dispatchEvent(new Event(resumeChanged));
}

async function sendCheckout(request: CheckoutRequest): Promise<CheckoutResult> {
  const response = await fetch(checkoutPath, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(15_000),
  });
  return response.json();
}

function focusConfirmation(output: HTMLOutputElement | null) {
  output?.focus();
}

export function CheckoutPage({
  siteKey,
  prepaidAvailable,
  guestOrdersAvailable,
}: {
  siteKey: string | null;
  prepaidAvailable: boolean;
  guestOrdersAvailable: boolean;
}) {
  const intl = useIntl();
  const router = useRouter();
  const bag = useBag();
  const [review, setReview] = useState<CheckoutReview>();
  const [locked, setLocked] = useState(false);
  const [placed, setPlaced] = useState<Extract<CheckoutResult, { status: "placed" }>>();
  const [feedback, setFeedback] = useState("");
  const [pending, setPending] = useState(false);
  const [verificationToken, setVerificationToken] = useState<string>();
  const [method, setMethod] = useState<CheckoutMethod>("cod");
  const [activeKey, setActiveKey] = useState<string>();
  const [retryKey, setRetryKey] = useState<string>();
  const storedAttempt = useSyncExternalStore(subscribeStoredAttempt, readStoredAttempt, () => null);
  const attemptKey = activeKey ?? decodeStoredKey(storedAttempt);
  const recovering = attemptKey && !locked && retryKey !== attemptKey;
  const [paymentSession, setPaymentSession] = useState<ReadyPayment>();
  const [paymentFinished, setPaymentFinished] = useState(false);
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);
  const money = (paise: number) =>
    intl.formatNumber(paise / 100, {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });

  function finishOrder(
    result: Extract<CheckoutResult, { status: "placed" }>,
    items: CheckoutItem[],
  ) {
    bag.removePurchased(items);
    storeCheckoutKey();
    setPlaced(result);
    void router.invalidate();
  }

  async function checkOrder(open = false) {
    if (!attemptKey || pending) return;
    setPending(true);
    setFeedback(msg("reviewing"));
    try {
      const proof = open && paymentSession ? await openRazorpayCheckout(paymentSession) : null;
      if (proof) setPaymentSession(undefined);
      const result = await sendCheckout({
        action: "orderStatus",
        key: attemptKey,
        proof: proof ?? undefined,
      });
      if (result.status === "placed") {
        finishOrder(result, result.items ?? []);
      } else if (result.status === "orderNotFound") {
        setPaymentSession(undefined);
        setRetryKey(attemptKey);
        setLocked(false);
        setFeedback(msg(result.status));
      } else if (result.status === "paymentReady") {
        setLocked(false);
        setPaymentSession(result);
        setFeedback("");
      } else if (result.status === "paymentExpired" || result.status === "paymentReview") {
        setPaymentSession(undefined);
        setActiveKey(attemptKey);
        setLocked(false);
        setPaymentFinished(true);
        if (result.status === "paymentExpired") storeCheckoutKey();
        setFeedback(
          result.status === "paymentReview"
            ? intl.formatMessage(paymentReviewText, { reference: result.reference })
            : msg("paymentExpired"),
        );
      } else {
        if (result.status === "paymentPending") {
          setLocked(false);
          setPaymentSession(undefined);
        }
        setFeedback(
          msg(
            result.status === "paymentPending" || result.status === "rateLimited"
              ? result.status
              : "retryNeeded",
          ),
        );
      }
    } catch {
      setFeedback(msg(open ? "paymentUnavailable" : "retryNeeded"));
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (locked) {
      await checkOrder();
      return;
    }
    const data = new FormData(event.currentTarget);
    const read = (field: keyof CheckoutAddress) => String(data.get(field) ?? "");
    const address = {
      name: read("name"),
      phone: read("phone"),
      email: read("email").trim() || undefined,
      line: read("line"),
      city: read("city"),
      region: read("region"),
      pin: read("pin"),
    };
    const items = bag.lines.map(({ size, quantity }) => ({ id: size.id, quantity }));
    const coupon = String(data.get("coupon") ?? "").trim() || undefined;
    const request: Extract<CheckoutRequest, { action: "place" | "review" }> =
      review && verificationToken
        ? {
            action: "place",
            items,
            method,
            coupon: review.coupon?.code,
            address,
            quote: review.quote,
            key: retryKey ?? crypto.randomUUID(),
            verificationToken,
          }
        : { action: "review", items, pin: address.pin, phone: address.phone, method, coupon };
    if (review && request.action === "review") {
      setFeedback(msg("challengeRequired"));
      return;
    }
    const placing = request.action === "place";
    if (placing) {
      setVerificationToken(undefined);
      setLocked(true);
      setActiveKey(request.key);
      setRetryKey(undefined);
      storeCheckoutKey(request.key);
    }
    setPending(true);
    setFeedback(msg(placing ? "placing" : "reviewing"));

    try {
      const result = await sendCheckout(request);
      if (result.status === "placed") {
        finishOrder(result, request.items);
        return;
      }
      if (result.status === "paymentReview" || result.status === "paymentExpired") {
        if (result.status === "paymentExpired") storeCheckoutKey();
        setLocked(false);
        setPaymentFinished(true);
        setFeedback(
          result.status === "paymentReview"
            ? intl.formatMessage(paymentReviewText, { reference: result.reference })
            : msg(result.status),
        );
        return;
      }
      if (result.status === "paymentReady" || result.status === "paymentPending") {
        setLocked(false);
        if (result.status === "paymentReady") setPaymentSession(result);
        setFeedback(result.status === "paymentPending" ? msg(result.status) : "");
        return;
      }
      if (placing && result.status !== "unavailable" && result.status !== "rateLimited") {
        setLocked(false);
        if (result.status !== "keyConflict") setRetryKey(request.key);
      }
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
            <Text>
              {intl.formatMessage(placed.method === "prepaid" ? paidText : dueText, {
                amount: money(placed.due),
              })}
            </Text>
            <Inline>
              {guestOrdersAvailable ? (
                <Link
                  to="/my-orders"
                  preload={false}
                  search={{ claim: placed.reference }}
                  variant="primary"
                >
                  {msg("saveOrder")}
                </Link>
              ) : null}
              <Link to="/">{msg("continue")}</Link>
            </Inline>
          </>
        ) : (
          <>
            <Link to="/bag">{msg("back")}</Link>
            {recovering ? (
              <Stack>
                {paymentSession ? (
                  <Stack>
                    <Text variant="strong">
                      {intl.formatMessage(payText, { amount: money(paymentSession.amountPaise) })}
                    </Text>
                    <Text>{msg("hostedPayment")}</Text>
                  </Stack>
                ) : null}
                {!paymentFinished ? (
                  <Inline>
                    {paymentSession ? (
                      <Button disabled={pending} onClick={() => checkOrder(true)}>
                        {msg("openPayment")}
                      </Button>
                    ) : null}
                    <Button
                      variant={paymentSession ? "outline" : "primary"}
                      disabled={pending}
                      onClick={() => checkOrder()}
                    >
                      {msg("retry")}
                    </Button>
                  </Inline>
                ) : null}
                <output>
                  {feedback || (!paymentSession && !paymentFinished ? msg("recover") : "")}
                </output>
              </Stack>
            ) : siteKey && (bag.lines.length > 0 || locked) ? (
              <Form onSubmit={submit}>
                <TextField
                  name="name"
                  label={msg("name")}
                  autoComplete="shipping name"
                  required
                  maxLength={100}
                  readOnly={readOnly}
                />
                {prepaidAvailable && !review ? (
                  <ChoiceGroup
                    label={msg("paymentMethod")}
                    value={method}
                    disabled={readOnly}
                    onValueChange={(value) => {
                      setMethod(value === "prepaid" ? "prepaid" : "cod");
                      setFeedback("");
                    }}
                    options={[
                      { value: "cod", label: msg("payment"), disabled: false },
                      { value: "prepaid", label: msg("prepaid"), disabled: false },
                    ]}
                  />
                ) : null}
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
                {guestOrdersAvailable ? (
                  <TextField
                    name="email"
                    label={msg("email")}
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    readOnly={readOnly}
                  />
                ) : null}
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
                <TextField
                  name="coupon"
                  label={msg("coupon")}
                  autoComplete="off"
                  autoCapitalize="characters"
                  maxLength={couponCodeMaxLength}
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
                          {item.freeQuantity ? (
                            <Text variant="detail">
                              {intl.formatMessage(freeItemsText, { quantity: item.freeQuantity })}
                            </Text>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                    <Text>
                      {intl.formatMessage(subtotalText, { amount: money(review.subtotal) })}
                    </Text>
                    <Text>
                      {review.shipping === 0
                        ? msg("freeShipping")
                        : intl.formatMessage(shippingText, { amount: money(review.shipping) })}
                    </Text>
                    {review.coupon ? (
                      <Text>
                        {intl.formatMessage(couponSavingsText, {
                          code: review.coupon.code,
                          amount: money(review.coupon.discount),
                        })}
                      </Text>
                    ) : null}
                    <Text>{msg(method === "prepaid" ? "prepaid" : "payment")}</Text>
                    <Text variant="strong">
                      {intl.formatMessage(method === "prepaid" ? payText : dueText, {
                        amount: money(review.total),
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
                    {msg(
                      locked
                        ? "retry"
                        : review
                          ? method === "prepaid"
                            ? "continueToPayment"
                            : "place"
                          : "review",
                    )}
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
