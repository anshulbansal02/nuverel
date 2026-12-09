import template from "../../../.generated/email/sign-in.html?raw";
import { codeLength } from "./contacts";
import { codeEmailCopy, codePlaceholder } from "./email-copy";

const digits = new RegExp(`^[0-9]{${codeLength}}$`);

export function shopperCodeEmail(to: string, code: string) {
  if (!digits.test(code)) throw new Error("Invalid sign-in code");
  const { subject, expiry, security } = codeEmailCopy;
  const html = template.replace(codePlaceholder, code);
  if (html === template) throw new Error("Sign-in email code placeholder is missing");
  return { to, subject, html, text: [subject, code, expiry, security].join("\n\n") };
}
