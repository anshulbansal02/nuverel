import { storefrontName } from "../../../config/branding";
import { VerificationCodeEmail } from "../../../lib/email/verification-code";
import { storefrontLocale } from "../../../lib/i18n";
import { codeEmailCopy, codePlaceholder } from "../email-copy";

export default function SignInEmail() {
  return (
    <VerificationCodeEmail
      locale={storefrontLocale}
      brand={storefrontName}
      heading={codeEmailCopy.heading}
      code={codePlaceholder}
      expiry={codeEmailCopy.expiry}
      security={codeEmailCopy.security}
    />
  );
}
