import { z } from "zod";

const from = z.email();
const nonEmpty = z.string().trim().min(1);
export const emailDeliverySettings = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("resend"), from, resendKey: nonEmpty }),
  z.object({
    provider: z.literal("ses"),
    from,
    sesRegion: z.string().regex(/^[a-z]{2}(?:-[a-z]+)+-[0-9]+$/),
    sesAccessKey: nonEmpty,
    sesSecret: nonEmpty,
  }),
]);

type EmailDeliverySettings = z.infer<typeof emailDeliverySettings>;
type Email = { to: string; subject: string; html: string; text: string };
const sendTimeoutMs = 5_000;

export async function deliverShopperEmail(settings: EmailDeliverySettings, email: Email) {
  const signal = AbortSignal.timeout(sendTimeoutMs);
  if (settings.provider === "resend") {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...email, from: settings.from, to: [email.to] }),
      signal,
    });
    if (response.ok && z.object({ id: nonEmpty }).safeParse(await response.json()).success) return;
    if (!response.ok) await response.body?.cancel();
    throw new Error("Resend did not accept the message");
  }

  await deliverThroughSes(settings, email, signal);
}

async function deliverThroughSes(
  settings: Extract<EmailDeliverySettings, { provider: "ses" }>,
  { to, subject, html, text }: Email,
  signal: AbortSignal,
) {
  const { SESv2Client, SendEmailCommand } = await import("@aws-sdk/client-sesv2");
  const ses = new SESv2Client({
    credentials: {
      accessKeyId: settings.sesAccessKey,
      secretAccessKey: settings.sesSecret,
    },
    region: settings.sesRegion,
    maxAttempts: 1,
  });
  const result = await ses.send(
    new SendEmailCommand({
      FromEmailAddress: settings.from,
      Destination: { ToAddresses: [to] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: "UTF-8" },
          Body: {
            Html: { Data: html, Charset: "UTF-8" },
            Text: { Data: text, Charset: "UTF-8" },
          },
        },
      },
    }),
    { abortSignal: signal },
  );
  if (!result.MessageId) throw new Error("SES did not accept the message");
}
