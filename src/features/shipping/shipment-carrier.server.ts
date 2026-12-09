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
  allocateWaybill: () => Promise<string>;
  book: (order: ShipmentOrder, waybill: string) => Promise<boolean>;
  hasBooking: (reference: string, waybill: string) => Promise<boolean>;
  cancelBeforePickup: (reference: string, waybill: string) => Promise<boolean>;
};
