import { z } from "zod";

import type {
  DeliveryTracking,
  PickupCarrier,
  ReturnPickupCarrier,
  ShipmentCarrier,
  ShipmentOrder,
} from "./shipment-carrier.server";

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
        Status: z
          .object({
            Status: z.string(),
            StatusType: z.string().optional(),
            StatusDateTime: z.string().nullish(),
          })
          .optional(),
      }),
    }),
  ),
});
const pickupResponse = z.object({
  pickup_id: z.union([z.string().trim().min(1).max(80), z.int().positive()]),
});
const collectedStatuses = new Set([
  "picked up",
  "in transit",
  "dispatched",
  "out for delivery",
  "delivered",
]);
const trackingBatchSize = 50;
const reverseBookingStatuses = new Map([
  ["PP", ["open", "scheduled", "dispatched"]],
  ["PU", ["in transit", "pending", "dispatched"]],
  ["DL", ["dto"]],
]);
const localScanTime = z.iso.datetime({ local: true });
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

  async function manifest(
    order: Omit<ShipmentOrder, "id" | "method">,
    waybill: string,
    payment: { payment_mode: "COD" | "Prepaid" | "Pickup"; cod_amount: number },
    tax?: { seller_gst_tin: string; hsn_code: string },
  ) {
    const data = {
      pickup_location: { name: pickup },
      shipments: [
        {
          name: carrierText(order.recipient),
          add: carrierText(order.address),
          city: carrierText(order.city),
          state: carrierText(order.region),
          pin: order.pin,
          phone: order.phone.replace(/^\+91[ -]?/, ""),
          country: "India",
          client,
          order: order.reference,
          waybill,
          ...payment,
          ...tax,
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
    const { success, packages } = manifestation.parse(await request("/api/cmu/create.json", body));
    const match = packages[0];
    return (
      success &&
      packages.length === 1 &&
      match?.status === "Success" &&
      match.waybill === waybill &&
      match.refnum === order.reference
    );
  }

  const carrier: ShipmentCarrier = {
    id: "delhivery",
    pickupLocation: pickup,
    async allocateWaybill() {
      const params = new URLSearchParams({ cl: client });
      return waybillNumber.parse(await request(`/waybill/api/fetch/json/?${params}`));
    },
    book(order, waybill) {
      return manifest(order, waybill, {
        payment_mode: order.method === "cod" ? "COD" : "Prepaid",
        cod_amount: order.method === "cod" ? order.totalPaise / 100 : 0,
      });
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
  const returnPickupCarrier: ReturnPickupCarrier = {
    id: carrier.id,
    returnLocation: pickup,
    maxValuePaise: 50_000 * 100,
    allocateWaybill: carrier.allocateWaybill,
    bookReturn(shipment, waybill) {
      return manifest(
        shipment,
        waybill,
        { payment_mode: "Pickup", cod_amount: 0 },
        { seller_gst_tin: shipment.sellerGstin, hsn_code: shipment.hsnCodes.join(",") },
      );
    },
    async hasReturnBooking(reference, waybill) {
      const status = (await findShipment(reference, waybill))?.Status;
      return Boolean(
        status?.StatusType &&
        reverseBookingStatuses.get(status.StatusType)?.includes(status.Status.trim().toLowerCase()),
      );
    },
  };
  async function trackWaybills(waybills: string[]) {
    const params = new URLSearchParams({ waybill: waybills.join(",") });
    const { ShipmentData } = tracking.parse(await request(`/api/v1/packages/json/?${params}`));
    return new Map(ShipmentData.map(({ Shipment }) => [Shipment.AWB, Shipment]));
  }

  const deliveryTracking: DeliveryTracking = {
    id: carrier.id,
    async deliveredParcels(parcels) {
      const shipments = await trackWaybills(parcels.map(({ waybill }) => waybill));
      return parcels.flatMap(({ reference, waybill }) => {
        const shipment = shipments.get(waybill);
        const status = shipment?.Status;
        if (
          shipment?.ReferenceNo !== reference ||
          status?.StatusType !== "DL" ||
          status.Status.trim().toLowerCase() !== "delivered"
        )
          return [];
        const time = localScanTime.safeParse(status.StatusDateTime?.replace(" ", "T"));
        if (!time.success) return [];
        const timestamp = time.data.endsWith("Z") ? time.data : `${time.data}+05:30`;
        return [{ waybill, deliveredAt: Math.floor(Date.parse(timestamp) / 1000) }];
      });
    },
  };
  const pickupCarrier: PickupCarrier = {
    id: carrier.id,
    pickupLocation: pickup,
    async schedule({ date, time, expectedCount }) {
      const response = await fetch("https://staging-express.delhivery.com/fm/request/new/", {
        method: "POST",
        headers: {
          Authorization: `Token ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pickup_location: pickup,
          pickup_date: date,
          pickup_time: `${time}:00`,
          expected_package_count: expectedCount,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
      });
      if (response.status === 401 || response.status === 403 || response.status === 415) {
        return { status: "rejected" };
      }
      if (response.status !== 201) return { status: "review" };
      const parsed = pickupResponse.safeParse(await response.json());
      return parsed.success
        ? { status: "scheduled", carrierReference: String(parsed.data.pickup_id) }
        : { status: "review" };
    },
    async collectedWaybills(parcels) {
      const collected: string[] = [];
      for (let start = 0; start < parcels.length; start += trackingBatchSize) {
        const batch = parcels.slice(start, start + trackingBatchSize);
        const shipments = await trackWaybills(batch.map(({ waybill }) => waybill));
        for (const parcel of batch) {
          const shipment = shipments.get(parcel.waybill);
          if (shipment?.ReferenceNo !== parcel.reference || !shipment.Status) {
            throw new Error("Delhivery tracking could not confirm the parcel");
          }
          if (collectedStatuses.has(shipment.Status.Status.trim().toLowerCase())) {
            collected.push(parcel.waybill);
          }
        }
      }
      return collected;
    },
  };
  return {
    carrier,
    pickupCarrier,
    returnPickupCarrier,
    deliveryTracking,
    bookFrom: bookFrom.replace("T", " ").slice(0, -1),
  };
}
