import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../lib/ui/button";
import { FieldRow, Form, FormSection, NumberField } from "../../lib/ui/form";
import { Inline, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import {
  returnReceiptItemMessage,
  returnReceiptMessages as messages,
  staffReturnMessages,
} from "./messages";
import { returnReceiptSchema } from "./return-receipt-schema";
import type { readStaffReturn } from "./return-review.server";
import { saveStaffReturnReceipt } from "./staff-return-receipt";

type ReturnRequest = NonNullable<Awaited<ReturnType<typeof readStaffReturn>>>;

export function StaffReturnReceiptForm({
  reference,
  request,
}: {
  reference: string;
  request: ReturnRequest;
}) {
  const { formatMessage: msg } = useIntl();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<
    Awaited<ReturnType<typeof saveStaffReturnReceipt>> | "invalid"
  >();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const input = returnReceiptSchema.safeParse({
      reference,
      returnId: request.id,
      items: request.items.map(({ id }) => {
        const received = form.get(`received-${id}`);
        const restocked = form.get(`restocked-${id}`);
        return {
          id,
          received: received ? Number(received) : undefined,
          restocked: restocked ? Number(restocked) : undefined,
        };
      }),
    });
    if (!input.success) return setFeedback("invalid");
    setPending(true);
    setFeedback(undefined);
    try {
      const result = await saveStaffReturnReceipt({ data: input.data });
      setFeedback(result);
      if (result === "saved" || result === "alreadyRecorded" || result === "changed") {
        await router.invalidate();
      }
    } catch {
      setFeedback("unavailable");
    } finally {
      setPending(false);
    }
  }

  return (
    <Stack>
      {request.receivedAt === null ? (
        <>
          <Text variant="strong">{msg(messages.title)}</Text>
          <Text>{msg(messages.instructions)}</Text>
          <Form
            method="post"
            onSubmit={submit}
            aria-label={msg(messages.title)}
            aria-busy={pending}
          >
            {request.items.map(({ id, name, colour, size, quantity }) => (
              <FormSection
                key={id}
                legend={msg(returnReceiptItemMessage, { name, colour, size, quantity })}
                disabled={pending}
              >
                <FieldRow>
                  <NumberField
                    name={`received-${id}`}
                    label={msg(messages.received)}
                    min={0}
                    max={quantity}
                    step={1}
                    required
                  />
                  <NumberField
                    name={`restocked-${id}`}
                    label={msg(messages.restocked)}
                    min={0}
                    max={quantity}
                    step={1}
                    defaultValue="0"
                    required
                  />
                </FieldRow>
              </FormSection>
            ))}
            <Inline>
              <Button type="submit" disabled={pending}>
                {msg(messages.save)}
              </Button>
            </Inline>
          </Form>
        </>
      ) : null}
      <output>
        {pending
          ? msg(messages.saving)
          : feedback
            ? msg(feedback === "forbidden" ? staffReturnMessages.forbidden : messages[feedback])
            : null}
      </output>
    </Stack>
  );
}
