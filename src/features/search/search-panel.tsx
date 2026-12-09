import { useNavigate } from "@tanstack/react-router";
import { useId, useState, type FormEvent } from "react";
import { useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { Form } from "../../lib/ui/form";
import { Icon } from "../../lib/ui/icons";
import { Link } from "../../lib/ui/link";
import { SearchInput } from "../../lib/ui/search-input";
import { SidePanel } from "../../lib/ui/side-panel";
import type { Catalog } from "../catalog/catalog";
import { searchMessages, suggestionCount } from "./messages";
import { searchQueryLength } from "./search";

export function SearchPanel({ catalog }: { catalog: Catalog }) {
  const intl = useIntl();
  const navigate = useNavigate();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const msg = (key: keyof typeof searchMessages) => intl.formatMessage(searchMessages[key]);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) {
      void import("./search-index")
        .then(({ prepareProductSearch }) => prepareProductSearch(catalog))
        .catch(() => undefined);
    }
  }

  async function loadOptions(value: string) {
    const q = value.trim();
    if (q.length < 2) return [];
    const { findProducts } = await import("./search-index");
    return (await findProducts(catalog, { q }, 6)).map(({ slug, name }) => ({
      value: slug,
      label: name,
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    void navigate({ to: "/search", search: { q } });
  }

  return (
    <SidePanel
      open={open}
      onOpenChange={changeOpen}
      title={msg("title")}
      triggerLabel={msg("title")}
      closeLabel={msg("close")}
      trigger={<Icon name="search" />}
      initialFocus="input"
      footer={
        <Button type="submit" form={formId} disabled={!query.trim()}>
          {msg("submit")}
        </Button>
      }
    >
      <search>
        <Form id={formId} onSubmit={submit}>
          <SearchInput
            label={msg("label")}
            value={query}
            maxLength={searchQueryLength}
            loadingLabel={msg("searching")}
            errorLabel={msg("suggestionsError")}
            emptyLabel={msg("noSuggestions")}
            resultCount={(count) => intl.formatMessage(suggestionCount, { count })}
            loadOptions={loadOptions}
            onChange={setQuery}
            renderOption={({ value: slug }) => (
              <Link
                to="/products/$slug"
                params={{ slug }}
                variant="navigation"
                preload={false}
                onClick={() => setOpen(false)}
              />
            )}
          />
        </Form>
      </search>
    </SidePanel>
  );
}
