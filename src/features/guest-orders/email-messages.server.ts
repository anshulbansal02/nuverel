import { createIntl, defineMessage } from "react-intl";
import { storefrontName } from "../../config/branding";
import { storefrontLocale } from "../../lib/i18n";
import { codeLifetimeSeconds } from "./auth-options.server";

const subject = defineMessage<{ brand: string }>({
  id: "guestOrders.email.subject",
  defaultMessage: "Your {brand} sign-in code",
});

const body = defineMessage<{ brand: string; code: string; minutes: number }>({
  id: "guestOrders.email.body",
  defaultMessage:
    "Your {brand} sign-in code\n\n{code}\n\nThis code expires in {minutes, plural, one {# minute} other {# minutes}}. Keep it private.\n\nIf you didn’t request a code, you can ignore this email.",
});

const intl = createIntl({ locale: storefrontLocale, defaultLocale: storefrontLocale });

export function shopperCodeEmail(to: string, code: string) {
  const brand = storefrontName;
  return {
    to,
    subject: intl.formatMessage(subject, { brand }),
    text: intl.formatMessage(body, { brand, code, minutes: codeLifetimeSeconds / 60 }),
  };
}
