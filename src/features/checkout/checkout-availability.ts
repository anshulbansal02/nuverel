import { createServerFn } from "@tanstack/react-start";
import { checkoutSiteKey } from "./checkout-http.server";

export const loadCheckoutSiteKey = createServerFn({ method: "GET" }).handler(checkoutSiteKey);
