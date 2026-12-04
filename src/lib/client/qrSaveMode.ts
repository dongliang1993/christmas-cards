/**
 * How "save QR code" can work in this browser:
 * - share: the system share sheet, which on iOS offers "Save Image" (to Photos)
 * - download: a PNG download (desktop; Android, whose share sheet often lacks a save target)
 * - long-press: neither works (WeChat's browser, old iOS): tell the person to long-press the image
 */
export type QrSaveMode = "share" | "download" | "long-press";

export interface QrSaveEnv {
  ua: string;
  /** navigator.canShare({ files: [png] }) */
  canShareFiles: boolean;
  /** navigator.maxTouchPoints, to tell an iPad (which reports a Mac UA) from a Mac. */
  touchPoints: number;
}

export function qrSaveMode({ ua, canShareFiles, touchPoints }: QrSaveEnv): QrSaveMode {
  if (/MicroMessenger/i.test(ua)) return "long-press";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  if (ios) return canShareFiles ? "share" : "long-press";
  return "download";
}
