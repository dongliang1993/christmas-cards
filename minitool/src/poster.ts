/**
 * The image that leaves the mini-tool: the card's cover on paper, the
 * greeting under it, and at the foot the letter code (the whole letter as a
 * QR) with how to open it. Drawn in 2D so it never reads pixels back from WebGL.
 */
import QRCode from "qrcode";
import type { EditorDraft } from "@/lib/editor/editorState";
import { CARD_ASSETS } from "@/lib/cardAssets";
import { toPackagePath } from "./shims";

const W = 1080;
const H = 1800;
const PAPER = "#fbf8f2";
const INK = "#2b2622";
const MUTED = "#8a8077";
const PANEL = "#ffffff";
const PANEL_LINE = "#e7e0d6";
const FAMILY = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", serif';

/** The code panel at the foot of the poster. */
const PANEL_BOX = { x: 70, y: 1400, w: W - 140, h: 330 };
/** Whole pixels per QR module, so recompression keeps each module readable. */
const MIN_MODULE_PX = 5;
const MAX_QR_PX = 290;
const QUIET_MODULES = 2;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("封面图片加载失败"));
    img.src = toPackagePath(src);
  });
}

/** The words on the card, in the order they were written; the greeting is the title. */
export function cardText(draft: EditorDraft): string {
  return draft.elements
    .filter((e): e is Extract<typeof e, { kind: "text" }> => e.kind === "text" && e.slot !== "greeting")
    .map((e) => e.text.trim())
    .filter((t) => t.length > 0)
    .join("\n");
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  return text.split("\n").reduce<string[]>((lines, paragraph) => {
    let line = "";
    for (const ch of Array.from(paragraph)) {
      if (ctx.measureText(line + ch).width > maxWidth && line) {
        lines.push(line);
        line = ch;
      } else {
        line += ch;
      }
    }
    return lines.concat(line);
  }, []);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw the QR module by module at whole-pixel size; returns its side in px. */
function drawCode(ctx: CanvasRenderingContext2D, code: Uint8Array, x: number, y: number): number {
  const qr = QRCode.create([{ data: code, mode: "byte" }], { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const px = Math.max(MIN_MODULE_PX, Math.floor(MAX_QR_PX / (n + QUIET_MODULES * 2)));
  const side = (n + QUIET_MODULES * 2) * px;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, side, side);
  ctx.fillStyle = "#1c1917";
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (qr.modules.data[row * n + col]) ctx.fillRect(x + (col + QUIET_MODULES) * px, y + (row + QUIET_MODULES) * px, px, px);
    }
  }
  return side;
}

function drawCodePanel(ctx: CanvasRenderingContext2D, code: Uint8Array): void {
  const { x, y, w, h } = PANEL_BOX;
  ctx.save();
  ctx.shadowColor = "rgba(40, 30, 20, 0.08)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 28);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 28);
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  const side = drawCode(ctx, code, x + 20, y + (h - Math.min(h - 20, MAX_QR_PX)) / 2);
  const textX = x + 20 + side + 36;
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `600 44px ${FAMILY}`;
  ctx.fillText("拆开这封信", textX, y + 112);
  ctx.fillStyle = MUTED;
  ctx.font = `30px ${FAMILY}`;
  ctx.fillText("打开小红书「圣诞信」小工具", textX, y + 176);
  ctx.fillText("点「拆一封信」，选这张图", textX, y + 222);
}

export async function renderPoster(draft: EditorDraft, code: Uint8Array): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法生成图片");

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  const cover = await loadImage(CARD_ASSETS[draft.templateId].coverSrc);
  const coverH = 900;
  const coverW = (cover.width / cover.height) * coverH;
  ctx.save();
  ctx.shadowColor = "rgba(40, 30, 20, 0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.drawImage(cover, (W - coverW) / 2, 80, coverW, coverH);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `600 44px ${FAMILY}`;
  ctx.fillText(draft.recipientName ? `致 ${draft.recipientName}` : "圣诞快乐", W / 2, 1070);

  ctx.font = `34px ${FAMILY}`;
  ctx.fillStyle = MUTED;
  wrap(ctx, cardText(draft), W - 200)
    .slice(0, 5)
    .forEach((line, i) => ctx.fillText(line, W / 2, 1140 + i * 50));

  drawCodePanel(ctx, code);
  return canvas.toDataURL("image/png");
}
