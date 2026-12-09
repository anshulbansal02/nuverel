import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { CheckboxField, FieldRow, Form, TextField } from "../../lib/ui/form";
import { ExternalLink } from "../../lib/ui/link";
import { Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { manageWarehousePickup, type loadOrders } from "./load-orders";
import { orderMessages } from "./messages";

const warehouseCount = defineMessage<{ location: string; count: number }>({
  id: "orders.pickup.warehouseCount",
  defaultMessage: "{location} · {count, plural, one {# parcel ready} other {# parcels ready}}",
});
const carrierReference = defineMessage<{ reference: string }>({
  id: "orders.pickup.carrierReference",
  defaultMessage: "Pickup reference {reference}",
});
const requestedFor = defineMessage<{ date: string }>({
  id: "orders.pickup.requestedFor",
  defaultMessage: "Requested for {date}",
});

const messages = defineMessages({
  date: { id: "orders.pickup.date", defaultMessage: "Pickup date" },
  time: { id: "orders.pickup.time", defaultMessage: "Pickup time (IST)" },
  hours: {
    id: "orders.pickup.hours",
    defaultMessage: "Choose a time within your warehouse’s working hours.",
  },
  schedule: { id: "orders.pickup.schedule", defaultMessage: "Schedule pickup" },
  scheduling: { id: "orders.pickup.scheduling", defaultMessage: "Requesting pickup…" },
  submitting: {
    id: "orders.pickup.submitting",
    defaultMessage: "Waiting for Delhivery to confirm the pickup.",
  },
  refresh: { id: "orders.pickup.refresh", defaultMessage: "Refresh pickup status" },
  scheduled: { id: "orders.pickup.scheduled", defaultMessage: "Pickup scheduled" },
  review: {
    id: "orders.pickup.review",
    defaultMessage: "Check this pickup in Delhivery One before requesting another.",
  },
  dashboard: { id: "orders.pickup.dashboard", defaultMessage: "Open Delhivery One" },
  verifyClosed: {
    id: "orders.pickup.verifyClosed",
    defaultMessage: "I checked Delhivery One. This pickup is no longer open.",
  },
  close: { id: "orders.pickup.close", defaultMessage: "Check parcels and close pickup" },
  closing: { id: "orders.pickup.closing", defaultMessage: "Checking parcel tracking…" },
  closed: {
    id: "orders.pickup.closed",
    defaultMessage: "Pickup closed. Any uncollected parcels remain in Ready for pickup.",
  },
  countChanged: {
    id: "orders.pickup.countChanged",
    defaultMessage: "The parcel count changed. Review the updated count before scheduling.",
  },
  alreadyRequested: {
    id: "orders.pickup.alreadyRequested",
    defaultMessage: "This warehouse already has a pickup request.",
  },
  invalidTime: {
    id: "orders.pickup.invalidTime",
    defaultMessage: "Choose a future pickup date and time.",
  },
  rejected: {
    id: "orders.pickup.rejected",
    defaultMessage:
      "Delhivery rejected the request. Check the warehouse settings before trying again.",
  },
  pickupChanged: {
    id: "orders.pickup.changed",
    defaultMessage: "This pickup changed. Review the latest status.",
  },
  trackingUnavailable: {
    id: "orders.pickup.trackingUnavailable",
    defaultMessage: "Couldn’t verify parcel tracking. The pickup is still open. Try again.",
  },
  pickupError: {
    id: "orders.pickup.error",
    defaultMessage: "Couldn’t update the pickup. Refresh to check its status.",
  },
  forbidden: orderMessages.forbidden,
});

type Pickup = NonNullable<
  Extract<Awaited<ReturnType<typeof loadOrders>>, { status: "ready" }>["pickup"]
>;
type Feedback = Awaited<ReturnType<typeof manageWarehousePickup>>;

export function PickupScheduling({ pickup }: { pickup: Pickup }) {
  const intl = useIntl();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [verifiedPickupId, setVerifiedPickupId] = useState<string>();
  const [feedback, setFeedback] = useState<Feedback>();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);
  const active = pickup.active;
  const verifiedClosed = active !== undefined && verifiedPickupId === active.id;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (active && (!verifiedClosed || active.status === "submitting"))) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await manageWarehousePickup({
        data: active
          ? { action: "close", pickupId: active.id, verifiedClosed: true }
          : {
              action: "schedule",
              date: String(data.get("date") ?? ""),
              time: String(data.get("time") ?? ""),
              expectedCount: pickup.count,
            },
      });
      if (result !== "scheduled" && result !== "review") setFeedback(result);
      if (result === "closed") setVerifiedPickupId(undefined);
      await router.invalidate();
    } catch {
      setFeedback("pickupError");
    } finally {
      setPending(false);
    }
  }

  if (!active && !pickup.count && !feedback) return null;
  return (
    <Form onSubmit={submit}>
      <Text variant="strong">
        {intl.formatMessage(warehouseCount, {
          location: pickup.location,
          count: pickup.count,
        })}
      </Text>
      {active ? (
        <Stack>
          <output>{msg(active.status)}</output>
          <Text>
            {intl.formatMessage(requestedFor, {
              date: intl.formatDate(new Date(active.requestedFor * 1000), {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Kolkata",
              }),
            })}
          </Text>
          {active.carrierReference ? (
            <Text>
              {intl.formatMessage(carrierReference, {
                reference: active.carrierReference,
              })}
            </Text>
          ) : null}
          <div>
            <ExternalLink href="https://one.delhivery.com/" rel="noreferrer">
              {msg("dashboard")}
            </ExternalLink>
          </div>
          {active.status === "submitting" ? (
            <div>
              <Button variant="outline" onClick={() => router.invalidate()}>
                {msg("refresh")}
              </Button>
            </div>
          ) : (
            <>
              <CheckboxField
                label={msg("verifyClosed")}
                checked={verifiedClosed}
                disabled={pending}
                onCheckedChange={(checked) => setVerifiedPickupId(checked ? active.id : undefined)}
              />
              <div>
                <Button type="submit" disabled={!verifiedClosed || pending}>
                  {msg(pending ? "closing" : "close")}
                </Button>
              </div>
            </>
          )}
        </Stack>
      ) : pickup.count > 0 ? (
        <>
          <FieldRow>
            <TextField name="date" type="date" label={msg("date")} readOnly={pending} required />
            <TextField
              name="time"
              type="time"
              label={msg("time")}
              description={msg("hours")}
              readOnly={pending}
              required
            />
          </FieldRow>
          <div>
            <Button type="submit" disabled={pending}>
              {msg(pending ? "scheduling" : "schedule")}
            </Button>
          </div>
        </>
      ) : null}
      <output>{feedback ? msg(feedback) : null}</output>
    </Form>
  );
}
