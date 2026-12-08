import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";

import type { Catalog, Product, ProductColour, ProductSize } from "../catalog/catalog";

const storageKey = "nuverel:bag:v1";
type Quantities = Record<string, number>;
type BagLine = { product: Product; colour: ProductColour; size: ProductSize; quantity: number };

function decodeBag(snapshot: string): Quantities {
  try {
    const data: unknown = JSON.parse(snapshot);
    if (typeof data !== "object" || data === null || Array.isArray(data)) return {};
    const entries: [string, unknown][] = Object.entries(data);
    return Object.fromEntries(
      entries.filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === "number" && Number.isInteger(entry[1]) && entry[1] > 0,
      ),
    );
  } catch {
    return {};
  }
}

function createBagStorage() {
  const listeners = new Set<() => void>();
  let inMemory: string | undefined;

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    read() {
      try {
        return inMemory ?? window.localStorage.getItem(storageKey) ?? "{}";
      } catch {
        return "{}";
      }
    },
    write(quantities: Quantities) {
      const snapshot = JSON.stringify(quantities);
      try {
        window.localStorage.setItem(storageKey, snapshot);
        inMemory = undefined;
      } catch {
        inMemory = snapshot;
      }
      listeners.forEach((listener) => listener());
    },
  };
}

const BagContext = createContext<{
  quantities: Quantities;
  lines: BagLine[];
  subtotalPaise: number;
  ready: boolean;
  changeQuantity: (id: string, change: number) => boolean;
  remove: (id: string) => void;
  removePurchased: (items: { id: string; quantity: number }[]) => void;
} | null>(null);

export function BagProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const [storage] = useState(createBagStorage);
  const snapshot = useSyncExternalStore<string | null>(storage.subscribe, storage.read, () => null);
  const saved = snapshot === null ? {} : decodeBag(snapshot);
  const lines = catalog.products.flatMap((product) =>
    product.colours.flatMap((colour) =>
      colour.sizes.flatMap((size) => {
        const quantity = Math.min(saved[size.id] ?? 0, size.stock);
        return quantity > 0 ? [{ product, colour, size, quantity }] : [];
      }),
    ),
  );
  const quantities: Quantities = Object.fromEntries(
    lines.map(({ size, quantity }) => [size.id, quantity]),
  );

  function changeQuantity(id: string, change: number) {
    const size = catalog.products
      .flatMap((product) => product.colours.flatMap((colour) => colour.sizes))
      .find((variant) => variant.id === id);
    if (!size?.stock) return false;

    const current = decodeBag(storage.read());
    const previous = Math.min(current[id] ?? 0, size.stock);
    if (change < 0 && previous === 0) return false;

    const quantity = Math.max(1, Math.min(previous + change, size.stock));
    if (quantity === previous) return false;

    storage.write({ ...current, [id]: quantity });
    return true;
  }

  function remove(id: string) {
    const current = decodeBag(storage.read());
    delete current[id];
    storage.write(current);
  }

  function removePurchased(items: { id: string; quantity: number }[]) {
    const current = decodeBag(storage.read());
    for (const { id, quantity } of items) {
      const remaining = (current[id] ?? 0) - quantity;
      if (remaining > 0) current[id] = remaining;
      else delete current[id];
    }
    storage.write(current);
  }

  return (
    <BagContext.Provider
      value={{
        quantities,
        lines,
        subtotalPaise: lines.reduce(
          (sum, { colour, quantity }) => sum + Math.round(colour.priceInRupees * 100) * quantity,
          0,
        ),
        ready: snapshot !== null,
        changeQuantity,
        remove,
        removePurchased,
      }}
    >
      {children}
    </BagContext.Provider>
  );
}

export function useBag() {
  const bag = useContext(BagContext);
  if (!bag) throw new Error("BagProvider is missing");
  return bag;
}
