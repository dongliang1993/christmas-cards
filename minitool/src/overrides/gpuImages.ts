/**
 * Offline twin of src/lib/gpuImages.ts for the mini-tool container, where
 * fetch is blocked. Images load straight from their package path; bitmaps
 * are decoded from the <img> itself. Same exports, same flip contract.
 */
export const BITMAP_OPTIONS: ImageBitmapOptions = {
  imageOrientation: "flipY",
  premultiplyAlpha: "none",
  colorSpaceConversion: "none",
};

export function loadImageOnce(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`图片加载失败 ${src}`));
    img.src = src;
  });
}

/** Decode every distinct <img> into a bitmap; failures upload from the <img>. */
export async function decodeImages(sources: Iterable<unknown>): Promise<Map<object, ImageBitmap>> {
  if (typeof createImageBitmap === "undefined") return new Map();
  const images = Array.from(new Set(Array.from(sources))).filter(
    (s): s is HTMLImageElement => typeof HTMLImageElement !== "undefined" && s instanceof HTMLImageElement,
  );
  const decoded = await Promise.all(
    images.map((img) =>
      createImageBitmap(img, BITMAP_OPTIONS).then(
        (bitmap) => [img, bitmap] as const,
        () => null,
      ),
    ),
  );
  return new Map(decoded.filter((d): d is readonly [HTMLImageElement, ImageBitmap] => d !== null));
}

export function isPreflipped(source: unknown): boolean {
  return typeof ImageBitmap !== "undefined" && source instanceof ImageBitmap;
}
