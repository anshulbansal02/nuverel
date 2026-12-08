import { createServerFn } from "@tanstack/react-start";
import { isCheckoutAvailable } from "./checkout-http.server";

export const loadCheckoutAvailability = createServerFn({ method: "GET" }).handler(() =>
  isCheckoutAvailable(),
);
