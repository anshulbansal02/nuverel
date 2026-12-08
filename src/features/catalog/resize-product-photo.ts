import { photoWidths, productPhotoMaxHeight, productPhotoVariantBytes } from "./product-photos";

export async function resizeProductPhoto(file: File) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    if (image.width * image.height > 40_000_000) throw new Error("Photo has too many pixels");

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image resizing unavailable");

    const variants: Blob[] = [];
    for (const width of photoWidths(image.width)) {
      const height = Math.max(1, Math.round((image.height * width) / image.width));
      if (height > productPhotoMaxHeight) throw new Error("Photo is too tall");

      canvas.width = width;
      canvas.height = height;
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.82),
      );
      if (!blob || blob.type !== "image/webp" || blob.size > productPhotoVariantBytes) {
        throw new Error("Could not resize photo within the upload limit");
      }
      variants.push(blob);
    }
    return variants;
  } finally {
    image.close();
  }
}
