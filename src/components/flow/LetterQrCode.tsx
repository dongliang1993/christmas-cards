"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Toast, useToast } from "@/components/Toast";
import { track } from "@/lib/analytics/track";
import { qrSaveMode, type QrSaveMode } from "@/lib/client/qrSaveMode";

interface Props {
  url: string;
  recipientName: string;
}

/** Ink matches the panel's stone-900; a light quiet zone keeps it scannable. */
const QR_OPTIONS = {
  width: 512,
  margin: 2,
  errorCorrectionLevel: "M" as const,
  color: { dark: "#1c1917", light: "#ffffff" },
};

const FILE_NAME = "christmas-letter-qr.png";
const LONG_PRESS_HINT = "长按二维码图片，选择「保存图片」即可存到相册";
/** Long enough to read a full sentence. */
const TOAST_MS = 3500;
const PULSE_MS = 1600;

const BUTTON_LABEL: Record<QrSaveMode, string> = {
  share: "保存到相册",
  download: "下载二维码",
  "long-press": "保存到相册",
};

const HELP_TEXT: Record<QrSaveMode, (name: string) => string> = {
  share: () => "点下面的按钮，在弹出的菜单里选「存储图像」。",
  download: (name) => `下载后发给 ${name}，扫一扫就能打开。`,
  "long-press": () => "长按二维码图片，选择「保存图片」。",
};

function pngFile(dataUrl: string): File {
  const bytes = Uint8Array.from(atob(dataUrl.split(",")[1]), (c) => c.charCodeAt(0));
  return new File([bytes], FILE_NAME, { type: "image/png" });
}

function detectMode(dataUrl: string): QrSaveMode {
  const canShareFiles = typeof navigator.canShare === "function" && navigator.canShare({ files: [pngFile(dataUrl)] });
  return qrSaveMode({ ua: navigator.userAgent, canShareFiles, touchPoints: navigator.maxTouchPoints ?? 0 });
}

function downloadPng(dataUrl: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = FILE_NAME;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

/** The letter's link as a QR code, to scan from another screen or forward as a picture. */
export function LetterQrCode({ url, recipientName }: Props) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<QrSaveMode>("download");
  const [failed, setFailed] = useState(false);
  const [pulse, setPulse] = useState(false);
  const { toast, show } = useToast(TOAST_MS);

  useEffect(() => {
    let live = true;
    import("qrcode")
      .then((QRCode) => QRCode.toDataURL(url, QR_OPTIONS))
      .then((png) => {
        if (!live) return;
        setDataUrl(png);
        setMode(detectMode(png));
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [url]);

  const pointAtImage = () => {
    setPulse(true);
    setTimeout(() => setPulse(false), PULSE_MS);
    show({ tone: "ok", text: LONG_PRESS_HINT });
  };

  const save = async () => {
    if (!dataUrl) return;
    track("qr_saved", { mode });
    if (mode === "long-press") return pointAtImage();
    if (mode === "download") {
      downloadPng(dataUrl);
      show({
        tone: "ok",
        text: isAndroid() ? "二维码已下载，可在相册的「下载」里找到" : `已下载 ${FILE_NAME}，在浏览器的下载列表里`,
      });
      return;
    }
    try {
      await navigator.share({ files: [pngFile(dataUrl)] });
    } catch (error) {
      // Closing the sheet is a choice, not a failure; anything else falls back to long-press.
      if ((error as DOMException).name !== "AbortError") pointAtImage();
    }
  };

  if (failed) return null;

  return (
    <div className="flex items-center gap-4 rounded-xl border border-stone-200 bg-white p-3">
      <div
        className={`h-28 w-28 shrink-0 overflow-hidden rounded-lg bg-stone-50 transition-shadow duration-300 ${pulse ? "shadow-[0_0_0_3px_#d97706] motion-safe:animate-pulse" : ""}`}
      >
        {dataUrl && <img src={dataUrl} alt={`寄给 ${recipientName} 的信的二维码`} className="h-full w-full" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-stone-900">扫码拆信</p>
        <p className="mt-1 text-xs leading-relaxed text-stone-500">{HELP_TEXT[mode](recipientName)}</p>
        <button
          type="button"
          disabled={!dataUrl}
          onClick={() => void save()}
          className="mt-2 flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs text-stone-700 hover:bg-stone-50 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          {BUTTON_LABEL[mode]}
        </button>
      </div>
      <Toast toast={toast} />
    </div>
  );
}
