export type PaymentSession = {
  id: string;
  reference: string;
  amountPaise: number;
};

export type PaymentProof = {
  orderId: string;
  paymentId: string;
  signature: string;
};

export type PaymentState = { status: "unpaid" | "pending" } | { status: "captured"; id: string };

export type PaymentProvider = {
  id: string;
  publicKey: string;
  minimumAmountPaise: number;
  createSession: (order: { reference: string; amountPaise: number }) => Promise<PaymentSession>;
  findSession: (reference: string) => Promise<PaymentSession | null>;
  verifyProof: (proof: PaymentProof) => Promise<boolean>;
  readPayment: (sessionId: string, amountPaise: number) => Promise<PaymentState>;
  processRefund: (refund: {
    id: string;
    paymentId: string;
    amountPaise: number;
    providerRefundId: string | null;
  }) => Promise<{ id: string; status: "pending" | "processed" | "failed" }>;
  readFullRefund: (payment: {
    sessionId: string;
    paymentId: string;
    amountPaise: number;
  }) => Promise<{ id: string; amountPaise: number } | null>;
  readRefundBalance: (payment: {
    sessionId: string;
    paymentId: string;
    amountPaise: number;
  }) => Promise<number | null>;
  findRefund: (refund: {
    id: string;
    paymentId: string;
    amountPaise: number;
  }) => Promise<{ id: string; status: "pending" | "processed" | "failed" } | null>;
};
