import { defineMessages } from "react-intl";

export const sellerMessages = defineMessages({
  settings: { id: "seller.settings.title", defaultMessage: "Seller settings" },
  orders: { id: "seller.settings.orders", defaultMessage: "Orders" },
  seller: { id: "seller.settings.seller", defaultMessage: "Seller details" },
  legalName: { id: "seller.settings.legalName", defaultMessage: "Legal seller name" },
  gstin: { id: "seller.settings.gstin", defaultMessage: "GSTIN" },
  gstinHelp: {
    id: "seller.settings.gstinHelp",
    defaultMessage: "Enter the 15-character GSTIN on the seller’s registration.",
  },
  registeredAddress: {
    id: "seller.settings.registeredAddress",
    defaultMessage: "Registered address",
  },
  save: { id: "seller.settings.save", defaultMessage: "Save seller details" },
  saving: { id: "seller.settings.saving", defaultMessage: "Saving seller details…" },
  saved: { id: "seller.settings.saved", defaultMessage: "Seller details saved." },
  invalid: {
    id: "seller.settings.invalid",
    defaultMessage: "Enter a legal seller name, GSTIN and registered address.",
  },
  conflict: {
    id: "seller.settings.conflict",
    defaultMessage:
      "Someone changed the seller details. Reload to review the latest settings before saving.",
  },
  forbidden: {
    id: "seller.settings.forbidden",
    defaultMessage: "You need staff access to manage seller settings.",
  },
  unavailable: {
    id: "seller.settings.unavailable",
    defaultMessage: "Couldn’t access seller settings. Reload to try again.",
  },
});
