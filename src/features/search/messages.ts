import { defineMessage, defineMessages } from "react-intl";

export const searchMessages = defineMessages({
  title: { id: "search.title", defaultMessage: "Search" },
  label: { id: "search.label", defaultMessage: "Search products" },
  close: { id: "search.close", defaultMessage: "Close search" },
  submit: { id: "search.submit", defaultMessage: "View results" },
  searching: { id: "search.searching", defaultMessage: "Searching…" },
  noSuggestions: { id: "search.noSuggestions", defaultMessage: "No suggestions." },
  suggestionsError: {
    id: "search.suggestionsError",
    defaultMessage: "Suggestions are unavailable. You can still view results.",
  },
  empty: {
    id: "search.empty",
    defaultMessage: "No matching products. Try another search.",
  },
  emptyFiltered: { id: "search.emptyFiltered", defaultMessage: "No products match these filters." },
  unavailable: {
    id: "search.unavailable",
    defaultMessage: "Search is temporarily unavailable. You can still browse the shop.",
  },
  size: { id: "search.size", defaultMessage: "Size" },
  category: { id: "search.category", defaultMessage: "Category" },
  allSizes: { id: "search.allSizes", defaultMessage: "All sizes" },
  allColours: { id: "search.allColours", defaultMessage: "All colours" },
  allCategories: { id: "search.allCategories", defaultMessage: "All categories" },
  clearFilters: { id: "search.clearFilters", defaultMessage: "Clear filters" },
});

export const suggestionCount = defineMessage<{ count: number }>({
  id: "search.suggestions",
  defaultMessage: "{count, plural, one {# suggestion} other {# suggestions}}",
});

export const searchResultsTitle = defineMessage<{ query: string }>({
  id: "search.results",
  defaultMessage: "Results for “{query}”",
});

export const searchResultsCount = defineMessage<{ count: number }>({
  id: "search.resultsCount",
  defaultMessage: "{count, plural, one {# product} other {# products}}",
});
