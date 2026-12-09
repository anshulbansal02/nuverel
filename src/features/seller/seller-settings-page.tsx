import { useState, type FormEvent } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../lib/ui/button";
import { Form, FormSection, TextAreaField, TextField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { sellerMessages as messages } from "./messages";
import { saveSellerSettings, type loadSellerSettings } from "./seller-settings";
import {
  gstinLength,
  gstinPattern,
  registeredAddressLimit,
  legalNameLimit,
  sellerSettingsSchema,
  type SellerSettings,
} from "./seller-settings-schema";

function SellerSettingsForm({ initial }: { initial: SellerSettings | null }) {
  const { formatMessage: msg } = useIntl();
  const [saved, setSaved] = useState(initial);
  const [feedback, setFeedback] = useState<
    "saved" | "invalid" | "conflict" | "forbidden" | "unavailable"
  >();
  const [pending, setPending] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const details = sellerSettingsSchema.safeParse({
      legalName: form.get("legalName"),
      gstin: form.get("gstin"),
      registeredAddress: form.get("registeredAddress"),
      version: saved?.version ?? 0,
    });
    if (!details.success) {
      setFeedback("invalid");
      return;
    }
    setFeedback(undefined);
    setPending(true);
    try {
      const result = await saveSellerSettings({ data: details.data });
      if (result.status === "saved") setSaved(result.settings);
      setFeedback(result.status);
    } catch {
      setFeedback("unavailable");
    } finally {
      setPending(false);
    }
  }

  return (
    <Form onSubmit={save} onChange={() => setFeedback(undefined)}>
      <FormSection key={saved?.version ?? 0} legend={msg(messages.seller)} disabled={pending}>
        <TextField
          name="legalName"
          label={msg(messages.legalName)}
          required
          maxLength={legalNameLimit}
          defaultValue={saved?.legalName}
        />
        <TextField
          name="gstin"
          label={msg(messages.gstin)}
          description={msg(messages.gstinHelp)}
          required
          maxLength={gstinLength}
          pattern={gstinPattern}
          autoCapitalize="characters"
          defaultValue={saved?.gstin}
        />
        <TextAreaField
          name="registeredAddress"
          label={msg(messages.registeredAddress)}
          required
          rows={3}
          maxLength={registeredAddressLimit}
          defaultValue={saved?.registeredAddress}
        />
      </FormSection>
      <Inline>
        <Button type="submit" disabled={pending}>
          {msg(pending ? messages.saving : messages.save)}
        </Button>
      </Inline>
      <output>{feedback ? msg(messages[feedback]) : null}</output>
    </Form>
  );
}

export function SellerSettingsPage({
  result,
}: {
  result: Awaited<ReturnType<typeof loadSellerSettings>>;
}) {
  const { formatMessage: msg } = useIntl();
  return (
    <Page>
      <Stack>
        <PageTitle>{msg(messages.settings)}</PageTitle>
        {result.status === "ready" ? (
          <>
            <div>
              <Link to="/admin/orders" search={{}}>
                {msg(messages.orders)}
              </Link>
            </div>
            <SellerSettingsForm initial={result.settings} />
          </>
        ) : (
          <Text>{msg(messages[result.status])}</Text>
        )}
      </Stack>
    </Page>
  );
}
