export type ShipmentOrder = {
  id: string;
  reference: string;
  createdDate: string;
  invoiceNumber: string;
  invoiceDate: string;
  recipient: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  pin: string;
  method: "cod" | "prepaid";
  totalPaise: number;
  quantity: number;
};

export type ShipmentCarrier = {
  id: string;
  pickupLocation: string;
  allocateWaybill: () => Promise<string>;
  book: (order: ShipmentOrder, waybill: string) => Promise<boolean>;
  hasBooking: (reference: string, waybill: string) => Promise<boolean>;
  cancelBeforePickup: (reference: string, waybill: string) => Promise<boolean>;
};

export type PickupParcel = { reference: string; waybill: string };

export type ReturnShipment = Omit<ShipmentOrder, "id" | "method"> & {
  sellerGstin: string;
  hsnCodes: string[];
};

export type ReturnPickupCarrier = Pick<ShipmentCarrier, "id" | "allocateWaybill"> & {
  returnLocation: string;
  maxValuePaise: number;
  bookReturn: (shipment: ReturnShipment, waybill: string) => Promise<boolean>;
  hasReturnBooking: (reference: string, waybill: string) => Promise<boolean>;
};

export type DeliveryTracking = {
  id: string;
  deliveredParcels: (
    parcels: PickupParcel[],
  ) => Promise<{ waybill: string; deliveredAt: number }[]>;
};

export type PickupCarrier = Pick<ShipmentCarrier, "id" | "pickupLocation"> & {
  schedule: (pickup: {
    date: string;
    time: string;
    expectedCount: number;
  }) => Promise<
    { status: "scheduled"; carrierReference: string } | { status: "rejected" | "review" }
  >;
  collectedWaybills: (parcels: PickupParcel[]) => Promise<string[]>;
};
