import { storefrontName } from "../../config/branding";
import type { CheckoutResult } from "./checkout";
import type { PaymentProof } from "./payment-provider.server";

type Session = Extract<CheckoutResult, { status: "paymentReady" }>;
type Confirmed = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type RazorpayConstructor = new (options: {
  key: string;
  order_id: string;
  amount: number;
  currency: "INR";
  name: string;
  timeout: number;
  handler: (response: Confirmed) => void;
  modal: { ondismiss: () => void };
}) => { open: () => void };

type RazorpayWindow = Window & { Razorpay?: RazorpayConstructor };
let loading: Promise<RazorpayConstructor> | undefined;

function loadRazorpay() {
  const browser = window as RazorpayWindow;
  if (browser.Razorpay) return Promise.resolve(browser.Razorpay);
  loading ??= new Promise<RazorpayConstructor>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    const timeout = window.setTimeout(() => failed(), 10_000);
    const failed = () => {
      window.clearTimeout(timeout);
      script.remove();
      loading = undefined;
      reject(new Error("Razorpay Checkout failed to load"));
    };
    script.addEventListener(
      "load",
      () => {
        window.clearTimeout(timeout);
        if (browser.Razorpay) resolve(browser.Razorpay);
        else failed();
      },
      { once: true },
    );
    script.addEventListener("error", failed, { once: true });
    document.head.appendChild(script);
  });
  return loading;
}

export async function openRazorpayCheckout(session: Session): Promise<PaymentProof | null> {
  const Razorpay = await loadRazorpay();
  const timeout = session.expiresAt - Math.floor(Date.now() / 1000);
  if (timeout <= 0) return null;

  return new Promise((resolve) => {
    const checkout = new Razorpay({
      key: session.publicKey,
      order_id: session.orderId,
      amount: session.amountPaise,
      currency: "INR",
      name: storefrontName,
      timeout,
      handler: (response) =>
        resolve({
          orderId: response.razorpay_order_id,
          paymentId: response.razorpay_payment_id,
          signature: response.razorpay_signature,
        }),
      modal: { ondismiss: () => resolve(null) },
    });
    checkout.open();
  });
}
