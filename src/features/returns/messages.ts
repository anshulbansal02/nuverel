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

export const shopperReturnMessages = defineMessages({
  request: { id: "returns.request.title", defaultMessage: "Request return" },
  hide: { id: "returns.request.hide", defaultMessage: "Close return form" },
  items: { id: "returns.request.items", defaultMessage: "Items to return" },
  reason: { id: "returns.request.reason", defaultMessage: "Reason for return" },
  chooseReason: { id: "returns.request.chooseReason", defaultMessage: "Choose a reason" },
  changeOfMind: { id: "returns.reason.changeOfMind", defaultMessage: "Changed my mind" },
  fit: { id: "returns.reason.fit", defaultMessage: "Size or fit issue" },
  damaged: { id: "returns.reason.damaged", defaultMessage: "Damaged or defective item" },
  wrongItem: { id: "returns.reason.wrongItem", defaultMessage: "Wrong item received" },
  notAsDescribed: {
    id: "returns.reason.notAsDescribed",
    defaultMessage: "Item differs from the description",
  },
  note: { id: "returns.request.note", defaultMessage: "Note (optional)" },
  freeShipping: { id: "returns.request.freeShipping", defaultMessage: "Free reverse shipping" },
  submit: { id: "returns.request.submit", defaultMessage: "Submit return request" },
  submitting: { id: "returns.request.submitting", defaultMessage: "Submitting…" },
  requested: {
    id: "returns.request.received",
    defaultMessage: "Return request received. We’ll review it and follow up.",
  },
  expired: {
    id: "returns.request.expired",
    defaultMessage:
      "The online return window has closed. Contact the shop if the item was damaged, incorrect, or differed from its description.",
  },
  invalid: {
    id: "returns.request.invalid",
    defaultMessage: "Select at least one item to return and choose a reason.",
  },
  policyChanged: {
    id: "returns.request.policyChanged",
    defaultMessage: "The return policy changed. Review the current fee before submitting again.",
  },
  ineligible: {
    id: "returns.request.ineligible",
    defaultMessage: "This return couldn’t be submitted. Check the quantities and return window.",
  },
  unavailable: {
    id: "returns.request.unavailable",
    defaultMessage: "Couldn’t submit your request. Try again.",
  },
  wait: {
    id: "returns.request.wait",
    defaultMessage: "Wait a moment and try again.",
  },
});
