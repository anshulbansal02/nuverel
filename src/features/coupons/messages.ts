import { defineMessages } from "react-intl";

export const couponMessages = defineMessages({
  title: { id: "coupons.title", defaultMessage: "Coupons" },
  create: { id: "coupons.create", defaultMessage: "Create coupon" },
  forbidden: {
    id: "coupons.forbidden",
    defaultMessage: "You need staff access to manage coupons.",
  },
  unavailable: {
    id: "coupons.unavailable",
    defaultMessage: "Coupons are unavailable. Try again in a moment.",
  },
  startsAt: { id: "coupons.startsAt", defaultMessage: "Start date" },
  endsAt: { id: "coupons.endsAt", defaultMessage: "End date" },
  minimum: { id: "coupons.minimum", defaultMessage: "Minimum spend" },
  includesSale: { id: "coupons.includesSale", defaultMessage: "Include sale items" },
  phoneLimit: { id: "coupons.phoneLimit", defaultMessage: "Limit per phone number" },
});
