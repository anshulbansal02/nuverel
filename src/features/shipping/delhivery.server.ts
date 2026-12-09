import { z } from "zod";

import type { ShipmentCarrier } from "./shipment-carrier.server";

const waybillNumber = z.string().regex(/^\d{8,24}$/);
const manifestation = z.object({
  success: z.boolean(),
  packages: z.array(z.object({ waybill: waybillNumber, refnum: z.string(), status: z.string() })),
});
const tracking = z.object({
  ShipmentData: z.array(
    z.object({
      Shipment: z.object({
        AWB: waybillNumber,
        ReferenceNo: z.string(),
        Status: z.object({ Status: z.string(), StatusType: z.string() }).optional(),
      }),
    }),
  ),
});
const stagingConfig = z.object({
  token: z.string().trim().min(1),
  client: z.string().trim().min(1),
  pickup: z.string().trim().min(1),
  bookFrom: z.iso.datetime({ precision: 0 }),
  parcel: z.object({
    weightGrams: z.int().positive(),
    lengthCm: z.number().positive(),
    widthCm: z.number().positive(),
    heightCm: z.number().positive(),
    description: z.string().trim().min(1),
    mode: z.enum(["Surface", "Express"]),
  }),
});

function carrierText(value: string) {
  return value.replace(/[&%#;\\]/g, " ").trim();
}

export function delhiveryStagingBooking(config: {
  token: unknown;
  client: unknown;
  pickup: unknown;
  bookFrom: unknown;
  parcel: unknown;
}) {
  if (typeof config.parcel !== "string") return null;
  let parcelInput: unknown;
  try {
    parcelInput = JSON.parse(config.parcel);
  } catch {
    return null;
  }
  const parsed = stagingConfig.safeParse({ ...config, parcel: parcelInput });
  if (!parsed.success) return null;
  const { token, client, pickup, bookFrom, parcel } = parsed.data;

  async function request(path: string, body?: URLSearchParams | string): Promise<unknown> {
    const response = await fetch(`https://staging-express.delhivery.com${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Token ${token}`,
        Accept: "application/json",
        ...(typeof body === "string" ? { "Content-Type": "application/json" } : {}),
      },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error("Delhivery staging request rejected");
    return response.json();
  }

  async function findShipment(reference: string, waybill: string) {
    const params = new URLSearchParams({ waybill: waybillNumber.parse(waybill) });
    const { ShipmentData } = tracking.parse(await request(`/api/v1/packages/json/?${params}`));
    const match = ShipmentData[0]?.Shipment;
    return ShipmentData.length === 1 && match?.AWB === waybill && match.ReferenceNo === reference
      ? match
      : null;
  }

  const carrier: ShipmentCarrier = {
    id: "delhivery",
    async allocateWaybill() {
      const params = new URLSearchParams({ cl: client });
      return waybillNumber.parse(await request(`/waybill/api/fetch/json/?${params}`));
    },
    async book(order, waybill) {
      const consignee = {
        name: carrierText(order.recipient),
        add: carrierText(order.address),
        city: carrierText(order.city),
        state: carrierText(order.region),
        pin: order.pin,
        phone: order.phone.replace(/^\+91[ -]?/, ""),
        country: "India",
      };
      const data = {
        pickup_location: { name: pickup },
        shipments: [
          {
            ...consignee,
            client,
            order: order.reference,
            waybill,
            payment_mode: order.method === "cod" ? "COD" : "Prepaid",
            cod_amount: order.method === "cod" ? order.totalPaise / 100 : 0,
            total_amount: order.totalPaise / 100,
            order_date: order.createdDate,
            invoice_reference: order.invoiceNumber,
            seller_inv: order.invoiceNumber,
            seller_inv_date: order.invoiceDate,
            quantity: order.quantity,
            products_desc: carrierText(parcel.description),
            shipping_mode: parcel.mode,
            weight: parcel.weightGrams,
            shipment_length: parcel.lengthCm,
            shipment_width: parcel.widthCm,
            shipment_height: parcel.heightCm,
          },
        ],
      };
      const body = new URLSearchParams({ format: "json", data: JSON.stringify(data) });
      const { success, packages } = manifestation.parse(
        await request("/api/cmu/create.json", body),
      );
      const match = packages[0];
      return (
        success &&
        packages.length === 1 &&
        match?.status === "Success" &&
        match.waybill === waybill &&
        match.refnum === order.reference
      );
    },
    async hasBooking(reference, waybill) {
      return Boolean(await findShipment(reference, waybill));
    },
    async cancelBeforePickup(reference, waybill) {
      const current = (await findShipment(reference, waybill))?.Status;
      const cancelled = (status: typeof current) => {
        const name = status?.Status.toLowerCase();
        return (
          name === "cancelled" ||
          name === "canceled" ||
          (name === "returned" && status?.StatusType === "RT")
        );
      };
      if (cancelled(current)) return true;
      if (current?.StatusType !== "UD" || current.Status.toLowerCase() !== "manifested")
        return false;
      await request("/api/p/edit", JSON.stringify({ waybill, cancellation: "true" })).catch(
        () => null,
      );
      return cancelled((await findShipment(reference, waybill))?.Status);
    },
  };
  return { carrier, bookFrom: bookFrom.replace("T", " ").slice(0, -1) };
}
