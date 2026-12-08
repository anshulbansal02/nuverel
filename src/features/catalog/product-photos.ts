export const productPhotoWidths = [320, 640, 1280];
export const productPhotoSourceBytes = 12 * 1024 * 1024;
export const productPhotoVariantBytes = 1024 * 1024;
export const productPhotoMaxHeight = 4096;
export const productPhotoAltLimit = 240;

export const productPhotoEndpoint = "/api/admin/product-photos";
export const storefrontPhotoEndpoint = "/api/product-photos";

export function productPhotoUrl(endpoint: string, id: string, width: number) {
  return `${endpoint}?id=${encodeURIComponent(id)}&width=${width}`;
}

export function photoWidths(maxWidth: number) {
  return [...new Set(productPhotoWidths.map((width) => Math.min(width, maxWidth)))];
}

export type ProductPhotoRecord = {
  id: string;
  alt: string;
  variants: { width: number; height: number }[];
};

export type PhotoUploadStatus = "saved" | "invalid" | "notDraft" | "forbidden" | "unavailable";
