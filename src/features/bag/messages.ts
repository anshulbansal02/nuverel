import { defineMessage, defineMessages } from "react-intl";

export const bagMessages = {
  ...defineMessages({
    title: { id: "bag.title", defaultMessage: "Bag" },
    heading: { id: "bag.heading", defaultMessage: "Your bag" },
    view: { id: "bag.view", defaultMessage: "View bag" },
    close: { id: "bag.close", defaultMessage: "Close bag" },
    checkout: { id: "bag.checkout", defaultMessage: "Checkout" },
    loading: { id: "bag.loading", defaultMessage: "Loading your bag…" },
    empty: { id: "bag.empty", defaultMessage: "Your bag is empty." },
    remove: { id: "bag.remove", defaultMessage: "Remove" },
    undo: { id: "bag.undo", defaultMessage: "Undo" },
  }),
  open: defineMessage<{ count: number }>({
    id: "bag.open",
    defaultMessage: "Bag, {count, plural, one {# item} other {# items}}",
  }),
  variant: defineMessage<{ product: string; colour: string; size: string }>({
    id: "bag.variant",
    defaultMessage: "{product}, {colour}, size {size}",
  }),
  decrease: defineMessage<{ variant: string }>({
    id: "bag.decrease",
    defaultMessage: "Decrease quantity for {variant}",
  }),
  increase: defineMessage<{ variant: string }>({
    id: "bag.increase",
    defaultMessage: "Increase quantity for {variant}",
  }),
  removeVariant: defineMessage<{ variant: string }>({
    id: "bag.removeVariant",
    defaultMessage: "Remove {variant}",
  }),
  removed: defineMessage<{ variant: string }>({
    id: "bag.removed",
    defaultMessage: "{variant} removed",
  }),
  subtotal: defineMessage<{ amount: string }>({
    id: "bag.subtotal",
    defaultMessage: "Subtotal {amount}",
  }),
};
