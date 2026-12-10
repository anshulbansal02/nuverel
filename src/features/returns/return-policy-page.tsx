import { useState, type FormEvent } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../lib/ui/button";
import { Form, FormSection, NumberField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { orderMessages } from "../orders/messages";
import { returnPolicyMessages as messages } from "./messages";
import { saveReturnPolicy, type loadReturnPolicy } from "./return-policy";
import {
  returnPolicyFormSchema,
  returnWindowMaxDays,
  shippingFeeMaxPaise,
  type ReturnPolicy,
} from "./return-policy-schema";

function ReturnPolicyForm({ initial }: { initial: ReturnPolicy }) {
  const { formatMessage: msg } = useIntl();
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<
    Awaited<ReturnType<typeof saveReturnPolicy>>["status"] | "invalid"
  >();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const policy = returnPolicyFormSchema.safeParse({
      windowDays: form.get("windowDays"),
      shippingFeeRupees: form.get("shippingFeeRupees"),
      version: saved.version,
    });
    if (!policy.success) {
      setFeedback("invalid");
      return;
    }
    setFeedback(undefined);
    setSaving(true);
    try {
      const result = await saveReturnPolicy({ data: policy.data });
      if (result.status === "saved") setSaved(result.policy);
      setFeedback(result.status);
    } catch {
      setFeedback("unavailable");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Form onSubmit={save} onChange={() => setFeedback(undefined)}>
      <FormSection key={saved.version} legend={msg(messages.changeOfMind)} disabled={saving}>
        <NumberField
          name="windowDays"
          label={msg(messages.windowDays)}
          min={1}
          max={returnWindowMaxDays}
          step={1}
          defaultValue={String(saved.windowDays)}
          required
        />
        <NumberField
          name="shippingFeeRupees"
          label={msg(messages.shippingFee)}
          description={msg(messages.shippingHelp)}
          min={0}
          max={shippingFeeMaxPaise / 100}
          step={0.01}
          defaultValue={String(saved.changeOfMindShippingFeePaise / 100)}
          required
        />
      </FormSection>
      <Inline>
        <Button type="submit" disabled={saving}>
          {msg(saving ? messages.saving : messages.save)}
        </Button>
      </Inline>
      <output>{feedback ? msg(messages[feedback]) : null}</output>
    </Form>
  );
}

export function ReturnPolicyPage({
  result,
}: {
  result: Awaited<ReturnType<typeof loadReturnPolicy>>;
}) {
  const { formatMessage: msg } = useIntl();
  return (
    <Page>
      <Stack>
        <PageTitle>{msg(messages.title)}</PageTitle>
        <div>
          <Link to="/admin/orders" search={{}}>
            {msg(orderMessages.title)}
          </Link>
        </div>
        {result.status === "ready" ? (
          <ReturnPolicyForm initial={result.policy} />
        ) : (
          <Text>{msg(messages[result.status])}</Text>
        )}
      </Stack>
    </Page>
  );
}
