import { defineMessage, defineMessages } from "react-intl";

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
  approved: {
    id: "returns.request.approved",
    defaultMessage: "Return approved. The shop will share the next steps.",
  },
  pickupBooked: { id: "returns.pickup.shopperBooked", defaultMessage: "Return pickup booked." },
  receiptRecorded: {
    id: "returns.receipt.shopperRecorded",
    defaultMessage: "We received and checked your return.",
  },
  declined: { id: "returns.request.declined", defaultMessage: "Previous return request declined." },
  reviewed: {
    id: "returns.request.reviewed",
    defaultMessage: "The shop has reviewed this request.",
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

export const returnTrackingNumberMessage = defineMessage<{ number: string }>({
  id: "returns.pickup.shopperWaybill",
  defaultMessage: "Return tracking number {number}",
});

export const returnReceiptMessages = defineMessages({
  queue: { id: "returns.receipt.queue", defaultMessage: "Receive returns" },
  empty: { id: "returns.receipt.empty", defaultMessage: "No returns are awaiting receipt." },
  title: { id: "returns.receipt.title", defaultMessage: "Record return receipt" },
  instructions: {
    id: "returns.receipt.instructions",
    defaultMessage: "Enter 0 for missing items. Only items you can resell go back into stock.",
  },
  received: { id: "returns.receipt.received", defaultMessage: "Quantity received" },
  restocked: { id: "returns.receipt.restocked", defaultMessage: "Quantity to restock" },
  stockAdded: { id: "returns.receipt.stockAdded", defaultMessage: "Restocked" },
  date: { id: "returns.receipt.date", defaultMessage: "Received" },
  checked: { id: "returns.receipt.checked", defaultMessage: "Received and inspected" },
  save: { id: "returns.receipt.save", defaultMessage: "Record receipt and restock" },
  saving: { id: "returns.receipt.saving", defaultMessage: "Recording receipt…" },
  saved: { id: "returns.receipt.saved", defaultMessage: "Receipt recorded." },
  alreadyRecorded: {
    id: "returns.receipt.alreadyRecorded",
    defaultMessage: "The receipt was already recorded. The saved quantities are shown above.",
  },
  invalid: {
    id: "returns.receipt.invalid",
    defaultMessage:
      "Check each quantity. Restock up to the number received and receive up to the number approved.",
  },
  changed: {
    id: "returns.receipt.changed",
    defaultMessage:
      "The return or the requested quantities changed. Review the order and try again.",
  },
  unavailable: {
    id: "returns.receipt.unavailable",
    defaultMessage: "Couldn’t record receipt. Refresh the order and try again.",
  },
});

export const returnReceiptItemMessage = defineMessage<{
  name: string;
  colour: string;
  size: string;
  quantity: number;
}>({
  id: "returns.receipt.item",
  defaultMessage: "{name} · {colour} · {size} ({quantity, number} approved)",
});

export const returnRefundMessages = defineMessages({
  preview: { id: "returns.refund.preview", defaultMessage: "Refund preview" },
  receivedItems: { id: "returns.refund.receivedItems", defaultMessage: "Received items" },
  discount: { id: "returns.refund.discount", defaultMessage: "Discount on those items" },
  returnFee: { id: "returns.refund.returnFee", defaultMessage: "Return shipping deduction" },
  amount: { id: "returns.refund.amount", defaultMessage: "Estimated refund" },
  unavailable: { id: "returns.refund.unavailable", defaultMessage: "Unavailable" },
  verifyPayment: {
    id: "returns.refund.verifyPayment",
    defaultMessage: "Check the original payment before refunding this return.",
  },
  confirmCash: {
    id: "returns.refund.confirmCash",
    defaultMessage: "Verify that the cash payment was collected before refunding.",
  },
  balanceLimit: {
    id: "returns.refund.balanceLimit",
    defaultMessage: "Previous or pending refunds limit the available balance.",
  },
});

export const returnPickupMessages = defineMessages({
  title: { id: "returns.pickup.title", defaultMessage: "Return pickup" },
  status: { id: "returns.pickup.status", defaultMessage: "Status" },
  waybill: { id: "returns.pickup.waybill", defaultMessage: "Tracking number" },
  ready: { id: "returns.pickup.ready", defaultMessage: "Ready to book" },
  booking: { id: "returns.pickup.booking", defaultMessage: "Booking in progress" },
  review: { id: "returns.pickup.review", defaultMessage: "Booking unconfirmed" },
  booked: { id: "returns.pickup.booked", defaultMessage: "Booked" },
  book: { id: "returns.pickup.book", defaultMessage: "Book return pickup" },
  confirm: { id: "returns.pickup.confirm", defaultMessage: "Confirm booking" },
  confirmDescription: {
    id: "returns.pickup.confirmDescription",
    defaultMessage: "Ask the carrier to collect the approved items from the delivery address.",
  },
  check: { id: "returns.pickup.check", defaultMessage: "Check pickup status" },
  checking: { id: "returns.pickup.checking", defaultMessage: "Checking pickup status…" },
  stillUnconfirmed: {
    id: "returns.pickup.stillUnconfirmed",
    defaultMessage: "The carrier still hasn’t confirmed this pickup.",
  },
  saving: { id: "returns.pickup.saving", defaultMessage: "Booking return pickup…" },
  reviewHelp: {
    id: "returns.pickup.reviewHelp",
    defaultMessage:
      "Check the saved tracking number in the carrier dashboard if the booking stays unconfirmed.",
  },
  unavailable: {
    id: "returns.pickup.unavailable",
    defaultMessage: "Couldn’t update the pickup. Refresh the order and try again.",
  },
  carrierUnavailable: {
    id: "returns.pickup.carrierUnavailable",
    defaultMessage: "Carrier booking is unavailable.",
  },
  ineligible: {
    id: "returns.pickup.ineligible",
    defaultMessage: "This return is no longer eligible for pickup.",
  },
  missingDetails: {
    id: "returns.pickup.missingDetails",
    defaultMessage:
      "Check that the issued invoice, seller GSTIN, and item HSN codes are available.",
  },
  parcelValue: {
    id: "returns.pickup.parcelValue",
    defaultMessage: "This parcel exceeds the value we can book here. Review it with the carrier.",
  },
  waybillUnavailable: {
    id: "returns.pickup.waybillUnavailable",
    defaultMessage: "The carrier didn’t issue a tracking number. Try booking again.",
  },
});

export const staffReturnMessages = defineMessages({
  queue: { id: "returns.review.queue", defaultMessage: "Review returns" },
  empty: { id: "returns.review.empty", defaultMessage: "No returns to review." },
  title: { id: "returns.review.title", defaultMessage: "Return request" },
  status: { id: "returns.review.status", defaultMessage: "Status" },
  requested: { id: "returns.review.requested", defaultMessage: "Awaiting review" },
  approved: { id: "returns.review.approved", defaultMessage: "Approved" },
  declined: { id: "returns.review.declined", defaultMessage: "Declined" },
  date: { id: "returns.review.date", defaultMessage: "Requested" },
  shopperNote: { id: "returns.review.shopperNote", defaultMessage: "Shopper note" },
  shippingFee: { id: "returns.review.shippingFee", defaultMessage: "Reverse shipping fee" },
  approve: { id: "returns.review.approveAction", defaultMessage: "Approve return" },
  decline: { id: "returns.review.declineAction", defaultMessage: "Decline return" },
  back: { id: "returns.review.back", defaultMessage: "Back" },
  declineMessage: {
    id: "returns.review.declineMessage",
    defaultMessage: "Explanation shown to shopper",
  },
  saving: { id: "returns.review.saving", defaultMessage: "Saving decision…" },
  saved: { id: "returns.review.saved", defaultMessage: "Return decision saved." },
  changed: {
    id: "returns.review.changed",
    defaultMessage: "This request has already been reviewed. Check the current status.",
  },
  invalid: {
    id: "returns.review.invalid",
    defaultMessage: "Enter an explanation for the shopper.",
  },
  forbidden: { id: "returns.review.forbidden", defaultMessage: "Staff access is required." },
  unavailable: {
    id: "returns.review.unavailable",
    defaultMessage: "Couldn’t save the decision. Try again.",
  },
});
