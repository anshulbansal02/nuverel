import { createIntl, defineMessage, defineMessages } from "react-intl";
import { storefrontName } from "../../config/branding";
import { storefrontLocale } from "../../lib/i18n";
import { codeLifetimeSeconds } from "./contacts";

const subjectMessage = defineMessage<{ brand: string }>({
  id: "guestOrders.email.subject",
  defaultMessage: "Your {brand} sign-in code",
});

const expiryMessage = defineMessage<{ minutes: number }>({
  id: "guestOrders.email.expiry",
  defaultMessage: "This code expires in {minutes, plural, one {# minute} other {# minutes}}.",
});

const messages = defineMessages({
  heading: { id: "guestOrders.email.heading", defaultMessage: "Your sign-in code" },
  security: {
    id: "guestOrders.email.security",
    defaultMessage: "Keep this code private. If you didn’t request it, you can ignore this email.",
  },
});

const intl = createIntl({ locale: storefrontLocale, defaultLocale: storefrontLocale });

export const codePlaceholder = "__SHOPPER_SIGN_IN_CODE__";
export const codeEmailCopy = {
  subject: intl.formatMessage(subjectMessage, { brand: storefrontName }),
  heading: intl.formatMessage(messages.heading),
  expiry: intl.formatMessage(expiryMessage, { minutes: codeLifetimeSeconds / 60 }),
  security: intl.formatMessage(messages.security),
};
