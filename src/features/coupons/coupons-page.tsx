import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { Link } from "../../lib/ui/link";
import { Inline, Navigation, Page, PageTitle, Stack } from "../../lib/ui/page";
import { RecordList, RecordListItem } from "../../lib/ui/record-list";
import { Text } from "../../lib/ui/text";
import { couponTimeZone } from "./coupon-draft";
import { couponMessages } from "./messages";
import { setCouponActive, type loadCoupons } from "./staff-coupons";

const messages = defineMessages({
  stock: { id: "coupons.stock", defaultMessage: "Products & stock" },
  discount: { id: "coupons.discount", defaultMessage: "Discount" },
  groups: { id: "coupons.groups", defaultMessage: "Variant groups" },
  status: { id: "coupons.status", defaultMessage: "Status" },
  active: { id: "coupons.active", defaultMessage: "Active" },
  paused: { id: "coupons.paused", defaultMessage: "Paused" },
  scheduled: { id: "coupons.scheduled", defaultMessage: "Scheduled" },
  ended: { id: "coupons.ended", defaultMessage: "Ended" },
  exhausted: { id: "coupons.exhausted", defaultMessage: "Limit reached" },
  redemptions: { id: "coupons.redemptions", defaultMessage: "Redemptions" },
  saleItems: { id: "coupons.saleItems", defaultMessage: "Sale items" },
  included: { id: "coupons.included", defaultMessage: "Included" },
  excluded: { id: "coupons.excluded", defaultMessage: "Excluded" },
  immediate: { id: "coupons.immediate", defaultMessage: "Immediately" },
  noEnd: { id: "coupons.noEnd", defaultMessage: "No end date" },
  pause: { id: "coupons.pause", defaultMessage: "Pause" },
  resume: { id: "coupons.resume", defaultMessage: "Resume" },
  updated: { id: "coupons.updated", defaultMessage: "Coupon status updated." },
  endedOrMissing: {
    id: "coupons.endedOrMissing",
    defaultMessage: "This coupon has ended or is unavailable.",
  },
  error: {
    id: "coupons.error",
    defaultMessage: "Couldn’t confirm the change. Reload to check the coupon.",
  },
  empty: { id: "coupons.empty", defaultMessage: "No coupons on this page." },
  pagination: { id: "coupons.pagination", defaultMessage: "Coupon pages" },
  first: { id: "coupons.first", defaultMessage: "First page" },
  next: { id: "coupons.next", defaultMessage: "Next page" },
});

const percentageDetails = defineMessage<{ percent: string; maximum: string }>({
  id: "coupons.percentageDetails",
  defaultMessage: "{percent}, up to {maximum}",
});
const buyGetDetails = defineMessage<{ buy: number; get: number }>({
  id: "coupons.buyGetDetails",
  defaultMessage: "Buy {buy, number}, get {get, number} free",
});
const sameGroupDetails = defineMessage<{ count: number }>({
  id: "coupons.sameGroupDetails",
  defaultMessage: "{count, plural, one {# shared variant} other {# shared variants}}",
});
const separateGroupDetails = defineMessage<{ buy: number; get: number }>({
  id: "coupons.separateGroupDetails",
  defaultMessage: "{buy, number} qualifying · {get, number} free item variants",
});
const usage = defineMessage<{ count: number; limit: number }>({
  id: "coupons.usage",
  defaultMessage: "{count, number} of {limit, number}",
});
const changeLabel = defineMessage<{ action: string; code: string }>({
  id: "coupons.changeLabel",
  defaultMessage: "{action} {code}",
});

type Result = Awaited<ReturnType<typeof loadCoupons>>;

export function CouponsPage({ result, after }: { result: Result; after?: string }) {
  const intl = useIntl();
  const router = useRouter();
  const [pending, setPending] = useState<string>();
  const [feedback, setFeedback] = useState<"updated" | "endedOrMissing" | "error">();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);
  const money = (paise: number) =>
    intl.formatNumber(paise / 100, { style: "currency", currency: "INR" });
  const date = (seconds: number) =>
    intl.formatDate(seconds * 1000, { dateStyle: "medium", timeZone: couponTimeZone });

  async function change(code: string, active: boolean) {
    if (pending) return;
    setPending(code);
    setFeedback(undefined);
    try {
      const response = await setCouponActive({ data: { code, active } });
      await router.invalidate();
      setFeedback(
        response.status === "saved"
          ? "updated"
          : response.status === "endedOrMissing"
            ? "endedOrMissing"
            : "error",
      );
    } catch {
      setFeedback("error");
    } finally {
      setPending(undefined);
    }
  }

  return (
    <Page width="wide">
      <Stack>
        <PageTitle>{intl.formatMessage(couponMessages.title)}</PageTitle>
        {result.status === "ready" ? (
          <>
            <Inline>
              <Link to="/admin/stock">{msg("stock")}</Link>
              <Link to="/admin/coupons/new" variant="primary">
                {intl.formatMessage(couponMessages.create)}
              </Link>
            </Inline>
            <output>{feedback ? msg(feedback) : null}</output>
            {result.coupons.length > 0 ? (
              <RecordList>
                {result.coupons.map((coupon) => {
                  const action = msg(coupon.active ? "pause" : "resume");
                  const discount =
                    coupon.kind === "buy_get"
                      ? intl.formatMessage(buyGetDetails, {
                          buy: coupon.buyQuantity ?? 0,
                          get: coupon.getQuantity ?? 0,
                        })
                      : coupon.maxDiscount === null
                        ? money(coupon.value ?? 0)
                        : intl.formatMessage(percentageDetails, {
                            percent: intl.formatNumber((coupon.value ?? 0) / 10000, {
                              style: "percent",
                              maximumFractionDigits: 2,
                            }),
                            maximum: money(coupon.maxDiscount),
                          });
                  return (
                    <RecordListItem
                      key={coupon.code}
                      title={coupon.code}
                      fields={[
                        { label: msg("discount"), value: discount },
                        ...(coupon.kind === "buy_get"
                          ? [
                              {
                                label: msg("groups"),
                                value: coupon.getVariants
                                  ? intl.formatMessage(separateGroupDetails, {
                                      buy: coupon.buyVariants,
                                      get: coupon.getVariants,
                                    })
                                  : intl.formatMessage(sameGroupDetails, {
                                      count: coupon.buyVariants,
                                    }),
                              },
                            ]
                          : []),
                        {
                          label: msg("status"),
                          value: (
                            <Stack>
                              <Text variant="strong">{msg(coupon.status)}</Text>
                              {coupon.canChangeStatus ? (
                                <div>
                                  <Button
                                    variant="outline"
                                    disabled={Boolean(pending)}
                                    aria-label={intl.formatMessage(changeLabel, {
                                      action,
                                      code: coupon.code,
                                    })}
                                    aria-busy={pending === coupon.code}
                                    onClick={() => change(coupon.code, !coupon.active)}
                                  >
                                    {action}
                                  </Button>
                                </div>
                              ) : null}
                            </Stack>
                          ),
                        },
                        {
                          label: msg("redemptions"),
                          value:
                            coupon.redemptionLimit === null
                              ? intl.formatNumber(coupon.redemptions)
                              : intl.formatMessage(usage, {
                                  count: coupon.redemptions,
                                  limit: coupon.redemptionLimit,
                                }),
                        },
                        {
                          label: intl.formatMessage(couponMessages.startsAt),
                          value: coupon.startsAt ? date(coupon.startsAt) : msg("immediate"),
                        },
                        {
                          label: intl.formatMessage(couponMessages.endsAt),
                          value: coupon.endsAt === null ? msg("noEnd") : date(coupon.endsAt - 1),
                        },
                        {
                          label: msg("saleItems"),
                          value: msg(coupon.includesSale ? "included" : "excluded"),
                        },
                        ...(coupon.minSubtotal
                          ? [
                              {
                                label: intl.formatMessage(couponMessages.minimum),
                                value: money(coupon.minSubtotal),
                              },
                            ]
                          : []),
                        ...(coupon.phoneLimit
                          ? [
                              {
                                label: intl.formatMessage(couponMessages.phoneLimit),
                                value: intl.formatNumber(coupon.phoneLimit),
                              },
                            ]
                          : []),
                      ]}
                    />
                  );
                })}
              </RecordList>
            ) : (
              <Text>{msg("empty")}</Text>
            )}
            {after || result.next ? (
              <Navigation label={msg("pagination")}>
                {after ? (
                  <Link to="/admin/coupons" search={{}}>
                    {msg("first")}
                  </Link>
                ) : null}
                {result.next ? (
                  <Link to="/admin/coupons" search={{ after: result.next }}>
                    {msg("next")}
                  </Link>
                ) : null}
              </Navigation>
            ) : null}
          </>
        ) : (
          <Text>{intl.formatMessage(couponMessages[result.status])}</Text>
        )}
      </Stack>
    </Page>
  );
}
