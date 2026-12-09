import { useEffect, useState, type FormEvent } from "react";
import { useIntl } from "react-intl";
import { z } from "zod";
import { Button } from "../../lib/ui/button";
import { CodeField } from "../../lib/ui/code-field";
import { Form, TextField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Inline, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { sendAuthRequest, signInWithSavedPasskey } from "./browser-auth";
import { codeLength, codeRequest, codeResendSeconds } from "./contacts";
import { guestOrderMessages as messages } from "./messages";

const sent = z.object({ challenge: z.uuid() });

export function GuestOrderSignIn({ reference }: { reference?: string }) {
  const intl = useIntl();
  const [contact, setContact] = useState("");
  const [challenge, setChallenge] = useState<string>();
  const [pending, setPending] = useState(false);
  const [resendAt, setResendAt] = useState<number>();
  const [feedback, setFeedback] = useState<keyof typeof messages>();
  const msg = (key: keyof typeof messages) => intl.formatMessage(messages[key]);

  useEffect(() => {
    if (!resendAt) return;
    const timer = window.setTimeout(() => setResendAt(undefined), resendAt - Date.now());
    return () => window.clearTimeout(timer);
  }, [resendAt]);

  async function requestCode(value: string) {
    const input = { action: "send", contact: value, reference };
    if (!codeRequest.safeParse(input).success) return setFeedback("invalidContact");
    setPending(true);
    setContact(value);
    setFeedback(undefined);
    try {
      const response = await sendAuthRequest("code", input);
      if (response.status === 429) return setFeedback("wait");
      const result = sent.safeParse(await response.json());
      if (!response.ok || !result.success) return setFeedback("unavailable");
      setChallenge(result.data.challenge);
      setResendAt(Date.now() + codeResendSeconds * 1000);
      setFeedback("codeNote");
    } catch {
      setFeedback("unavailable");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    if (!challenge) return requestCode(String(data.get("contact") ?? ""));
    setPending(true);
    setFeedback(undefined);
    try {
      const response = await sendAuthRequest("code", {
        action: "verify",
        contact,
        challenge,
        code: data.get("code"),
      });
      if (response.ok) {
        await response.json();
        return window.location.replace("/my-orders");
      }
      setFeedback(
        response.status === 409 ? "claimExpired" : response.status === 429 ? "wait" : "invalidCode",
      );
    } catch {
      setFeedback("unavailable");
    } finally {
      setPending(false);
    }
  }

  async function signInWithPasskey() {
    setPending(true);
    setFeedback(undefined);
    try {
      if (await signInWithSavedPasskey()) window.location.replace("/my-orders");
      else setFeedback("passkeyFailed");
    } catch {
      setFeedback("passkeyFailed");
    } finally {
      setPending(false);
    }
  }

  return (
    <Stack>
      <Text>{msg(reference ? "claimNote" : "signInNote")}</Text>
      <Form method="post" onSubmit={submit} aria-busy={pending}>
        {challenge ? (
          <CodeField label={msg("code")} length={codeLength} disabled={pending} />
        ) : (
          <TextField
            name="contact"
            label={msg("contact")}
            defaultValue={contact}
            required
            maxLength={254}
            autoCapitalize="off"
          />
        )}
        <Inline>
          <Button type="submit" disabled={pending}>
            {msg(challenge ? "continue" : "send")}
          </Button>
          {!reference && !challenge ? (
            <Button variant="outline" disabled={pending} onClick={signInWithPasskey}>
              {msg("usePasskey")}
            </Button>
          ) : null}
          {challenge ? (
            <Button
              variant="quiet"
              disabled={pending || Boolean(resendAt)}
              onClick={() => requestCode(contact)}
            >
              {msg("resend")}
            </Button>
          ) : null}
        </Inline>
      </Form>
      {challenge ? (
        <Inline>
          <Button
            variant="quiet"
            disabled={pending}
            onClick={() => {
              setChallenge(undefined);
              setFeedback(undefined);
            }}
          >
            {msg("edit")}
          </Button>
        </Inline>
      ) : null}
      {reference ? (
        <Link to="/my-orders" search={{}}>
          {msg("title")}
        </Link>
      ) : null}
      <output aria-live="polite">
        {pending ? msg("waiting") : feedback ? msg(feedback) : null}
      </output>
    </Stack>
  );
}
