import { Minus, Plus, ShoppingBag, X } from "lucide-react";

const icons = { bag: ShoppingBag, close: X, minus: Minus, plus: Plus };

export function Icon({ name }: { name: keyof typeof icons }) {
  const Glyph = icons[name];
  return <Glyph className="size-5 shrink-0" aria-hidden="true" />;
}
