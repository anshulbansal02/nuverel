import { useAsyncOptions } from "@ui-sdk/react/async-options";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteLabel,
  AutocompleteList,
  AutocompleteStatus,
} from "@ui-sdk/react/autocomplete";
import type { ReactElement } from "react";

type SearchOption = { value: string; label: string };

export function SearchInput({
  label,
  value,
  maxLength,
  loadingLabel,
  errorLabel,
  emptyLabel,
  resultCount,
  loadOptions,
  onChange,
  renderOption,
}: {
  label: string;
  value: string;
  maxLength: number;
  loadingLabel: string;
  errorLabel: string;
  emptyLabel: string;
  resultCount: (count: number) => string;
  loadOptions: (query: string) => Promise<SearchOption[]>;
  onChange: (value: string) => void;
  renderOption: (option: SearchOption) => ReactElement;
}) {
  const options = useAsyncOptions(loadOptions, {
    debounce: 0,
    query: value,
    immediate: Boolean(value),
  });

  return (
    <Autocomplete
      value={value}
      filter={false}
      autoHighlight={false}
      items={options.items}
      status={options.status}
      onValueChange={(next, details) => {
        if (details.reason !== "item-press") {
          onChange(next);
          options.setQuery(next);
        }
      }}
    >
      <div className="grid min-w-0 gap-2">
        <AutocompleteLabel className="text-sm font-semibold">{label}</AutocompleteLabel>
        <AutocompleteInput
          type="search"
          maxLength={maxLength}
          autoComplete="off"
          enterKeyHint="search"
          className="min-h-11 w-full rounded-sm border border-control bg-canvas px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2"
        />
      </div>
      <AutocompleteContent className="max-h-64 w-(--anchor-width) overflow-y-auto rounded-sm border border-control bg-canvas p-1 text-ink shadow-lg">
        <AutocompleteStatus className="sr-only">
          {(state) => (!state.loading && state.count > 0 ? resultCount(state.count) : null)}
        </AutocompleteStatus>
        <AutocompleteEmpty className="px-3 py-2 text-sm text-muted">
          {(state) =>
            options.status === "error"
              ? errorLabel
              : state.loading
                ? loadingLabel
                : state.empty && state.query.trim().length >= 2
                  ? emptyLabel
                  : null
          }
        </AutocompleteEmpty>
        <AutocompleteList>
          {(state) =>
            (state.items as SearchOption[]).map((item) => (
              <AutocompleteItem
                key={item.value}
                value={item.value}
                label={item.label}
                render={renderOption(item)}
                className="flex min-h-11 cursor-pointer items-center rounded-sm px-3 py-2 text-sm wrap-anywhere data-highlighted:bg-media"
              >
                {item.label}
              </AutocompleteItem>
            ))
          }
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}
