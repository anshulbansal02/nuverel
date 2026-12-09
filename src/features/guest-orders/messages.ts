import { defineMessages } from "react-intl";

export const guestOrderMessages = defineMessages({
  title: { id: "guestOrders.title", defaultMessage: "My Orders" },
  saveOrder: { id: "guestOrders.saveOrder", defaultMessage: "Save this order" },
  claimNote: {
    id: "guestOrders.claimNote",
    defaultMessage:
      "Enter the mobile number or email used at checkout to find this order again later.",
  },
  signInNote: {
    id: "guestOrders.signInNote",
    defaultMessage: "Use the mobile number or email you used to save your orders.",
  },
  contact: { id: "guestOrders.contact", defaultMessage: "Mobile number or email" },
  send: { id: "guestOrders.send", defaultMessage: "Send me a code" },
  resend: { id: "guestOrders.resend", defaultMessage: "Send another code" },
  edit: { id: "guestOrders.edit", defaultMessage: "Change mobile number or email" },
  code: { id: "guestOrders.code", defaultMessage: "Six-digit code" },
  codeNote: {
    id: "guestOrders.codeNote",
    defaultMessage: "If that contact matches, you’ll get a code by text or email.",
  },
  continue: { id: "guestOrders.continue", defaultMessage: "Continue" },
  waiting: { id: "guestOrders.waiting", defaultMessage: "One moment…" },
  invalidContact: {
    id: "guestOrders.invalidContact",
    defaultMessage: "Enter an Indian mobile number or a valid email address.",
  },
  invalidCode: {
    id: "guestOrders.invalidCode",
    defaultMessage: "That code didn’t work. Check it or request a new one.",
  },
  claimExpired: {
    id: "guestOrders.claimExpired",
    defaultMessage:
      "This order can no longer be saved from this browser. Contact the store with your order reference.",
  },
  wait: { id: "guestOrders.wait", defaultMessage: "Please wait a minute before trying again." },
  unavailable: {
    id: "guestOrders.unavailable",
    defaultMessage: "My Orders is unavailable right now.",
  },
  usePasskey: { id: "guestOrders.usePasskey", defaultMessage: "Use a passkey" },
  savePasskey: { id: "guestOrders.savePasskey", defaultMessage: "Save a passkey" },
  passkeySaved: { id: "guestOrders.passkeySaved", defaultMessage: "Passkey saved." },
  passkeyFailed: {
    id: "guestOrders.passkeyFailed",
    defaultMessage: "The passkey didn’t work. Try again or use a code.",
  },
  signOut: { id: "guestOrders.signOut", defaultMessage: "Sign out" },
  signOutFailed: {
    id: "guestOrders.signOutFailed",
    defaultMessage: "Couldn’t sign out. Please try again.",
  },
  empty: {
    id: "guestOrders.empty",
    defaultMessage:
      "You have no recent saved orders. Contact the store for help with an older order.",
  },
  missing: {
    id: "guestOrders.missing",
    defaultMessage:
      "This order isn’t available here. Contact the store with your order reference if you need help.",
  },
  date: { id: "guestOrders.date", defaultMessage: "Placed" },
  total: { id: "guestOrders.total", defaultMessage: "Total" },
  status: { id: "guestOrders.status", defaultMessage: "Status" },
  preparing: { id: "guestOrders.preparing", defaultMessage: "Preparing" },
  packed: { id: "guestOrders.packed", defaultMessage: "Packed" },
  shipped: { id: "guestOrders.shipped", defaultMessage: "Shipped" },
  closed: { id: "guestOrders.closed", defaultMessage: "Closed" },
  tracking: { id: "guestOrders.tracking", defaultMessage: "Tracking number" },
  track: { id: "guestOrders.track", defaultMessage: "Track with Delhivery" },
  quantity: { id: "guestOrders.quantity", defaultMessage: "Quantity" },
  previous: { id: "guestOrders.previous", defaultMessage: "Newer orders" },
  next: { id: "guestOrders.next", defaultMessage: "Older orders" },
});
