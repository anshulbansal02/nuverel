import { defineMessages } from "react-intl";

export const returnPolicyMessages = defineMessages({
  title: { id: "returns.policy.title", defaultMessage: "Return policy" },
  changeOfMind: { id: "returns.policy.changeOfMind", defaultMessage: "Change-of-mind returns" },
  windowDays: {
    id: "returns.policy.window",
    defaultMessage: "Return window after delivery (days)",
  },
  shippingFee: { id: "returns.policy.shippingFee", defaultMessage: "Reverse shipping fee (₹)" },
  shippingHelp: {
    id: "returns.policy.shippingHelp",
    defaultMessage: "Enter 0 if the store covers reverse shipping.",
  },
  save: { id: "returns.policy.save", defaultMessage: "Save return policy" },
  saving: { id: "returns.policy.saving", defaultMessage: "Saving…" },
  saved: { id: "returns.policy.saved", defaultMessage: "Return policy saved." },
  invalid: {
    id: "returns.policy.invalid",
    defaultMessage:
      "Enter a window of 1 to 365 days and a fee in rupees with up to two decimal places.",
  },
  conflict: {
    id: "returns.policy.conflict",
    defaultMessage: "The policy changed while you were editing. Reload before saving again.",
  },
  forbidden: { id: "returns.policy.forbidden", defaultMessage: "Staff access is required." },
  unavailable: {
    id: "returns.policy.unavailable",
    defaultMessage: "Couldn’t access the return policy. Try again.",
  },
});
