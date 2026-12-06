import { storefrontLocale } from "../../lib/i18n";

export const rupees = new Intl.NumberFormat(storefrontLocale, {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
