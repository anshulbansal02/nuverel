import { createServerFn } from "@tanstack/react-start";
import { checkoutConfiguration } from "./checkout-http.server";

export const loadCheckoutConfiguration = createServerFn({ method: "GET" }).handler(
  checkoutConfiguration,
);
