/**
 * Find the letter code in a picture the recipient chose from their album.
 * The poster may come back resized or recompressed, so the image is tried at
 * a few sizes; jsQR is pure JS (no WASM, no network), as the container needs.
 */
import jsQR from "jsqr";
import { decodeLetter, type DecodeResult } from "./letterCode";

/** Longest side to scan at, largest first: big enough for small modules, small enough to stay quick. */
const SCAN_SIDES = [1600, 1100, 800];

function loadFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("这张图片打不开，换一张试试"));
    };
    img.src = url;
  });
}

function scanAt(img: HTMLImageElement, maxSide: number): Uint8Array | null {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
  return found ? Uint8Array.from(found.binaryData) : null;
}

/** Yield to the browser between sizes so the "正在拆信" state can paint. */
const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0));

export async function readLetterFromImage(file: File): Promise<DecodeResult> {
  let img: HTMLImageElement;
  try {
    img = await loadFile(file);
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : "这张图片打不开" };
  }
  let lastFailure: DecodeResult | null = null;
  for (const side of SCAN_SIDES) {
    await nextFrame();
    const bytes = scanAt(img, side);
    if (!bytes) continue;
    const result = decodeLetter(bytes);
    if (result.ok) return result;
    lastFailure = result;
  }
  return lastFailure ?? { ok: false, reason: "没在这张图里找到信件码，请选「圣诞信」生成的那张完整图片" };
}
