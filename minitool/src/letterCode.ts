/**
 * The letter code: a whole letter packed into the bytes of the QR printed on
 * the poster, so the recipient can open it offline from the image alone.
 *
 * Format v1 is compact JSON (UTF-8): enums travel as indexes, placements as
 * integers (x / y / rotation x1000, scale x100). The lists below are the wire
 * format: only ever append to them, never reorder or remove.
 *
 *   ["XC", 1, template, paper, envelope, [sealColor, stamp, initials], name, elements]
 *   sticker: [0, face, sticker, x, y, scale, rotation, z]
 *   text:    [1, face, x, y, scale, rotation, z, font, ink, slot (-1 = none), text]
 *
 * Decoding always re-validates against the letter rules (letterDraftSchema):
 * a code is untrusted input, whoever's picture it came from.
 */
import type { CardElement, LetterDraft } from "@/lib/letter/model";
import { letterDraftSchema } from "@/lib/letter/schema";

const MAGIC = "XC";
const VERSION = 1;

/** Kept below what a phone camera / recompressed image reads reliably (QR level M). */
export const LETTER_CODE_MAX_BYTES = 900;

const TEMPLATES = ["winter-moonlight", "forest-letter", "gift-atelier", "snow-town", "first-snow", "home-christmas", "sweet-dreams", "lantern-light"] as const;
const PAPERS = ["cold-press", "kraft", "pearl"] as const;
const ENVELOPES = ["ivory", "kraft", "sage", "midnight"] as const;
const SEAL_COLORS = ["red", "green", "gold", "navy"] as const;
const STAMPS = ["snowflake", "star", "holly", "reindeer", "gift", "initials"] as const;
const FACES = ["inside-left", "inside-right"] as const;
const FONTS = ["hand-en", "hand-zh", "serif"] as const;
const INKS = ["black", "red", "gold"] as const;
const SLOTS = ["greeting", "body", "signature"] as const;
const STICKERS = ["star-gold", "sparkles", "bell", "moon", "snowflake", "cloud", "holly", "pine-tree", "gift", "bow", "gingerbread", "stocking"] as const;

export type DecodeResult = { ok: true; letter: LetterDraft } | { ok: false; reason: string };

const NOT_A_LETTER = "这张图里没有找到信件码";
const BROKEN = "这封信的内容不完整，可能图片被压缩坏了";

function indexIn(list: readonly string[], value: string): number {
  const i = list.indexOf(value);
  if (i < 0) throw new Error(`信件码不支持：${value}`);
  return i;
}

function at<T extends string>(list: readonly T[], i: unknown): T {
  if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= list.length) throw new Error(BROKEN);
  return list[i];
}

function num(v: unknown, factor: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(BROKEN);
  return v / factor;
}

const q = (v: number, factor: number) => Math.round(v * factor);

function packElement(e: CardElement): unknown[] {
  const face = indexIn(FACES, e.face);
  const where = [q(e.x, 1000), q(e.y, 1000), q(e.scale, 100), q(e.rotation, 1000), e.z];
  if (e.kind === "sticker") return [0, face, indexIn(STICKERS, e.stickerId), ...where];
  return [1, face, ...where, indexIn(FONTS, e.font), indexIn(INKS, e.ink), e.slot ? indexIn(SLOTS, e.slot) : -1, e.text];
}

function unpackElement(raw: unknown): CardElement {
  if (!Array.isArray(raw)) throw new Error(BROKEN);
  const [kind, face] = raw;
  if (kind === 0) {
    const [, , sticker, x, y, scale, rotation, z] = raw;
    return { kind: "sticker", face: at(FACES, face), stickerId: at(STICKERS, sticker), x: num(x, 1000), y: num(y, 1000), scale: num(scale, 100), rotation: num(rotation, 1000), z: num(z, 1) };
  }
  if (kind === 1) {
    const [, , x, y, scale, rotation, z, font, ink, slot, text] = raw;
    if (typeof text !== "string") throw new Error(BROKEN);
    return {
      kind: "text",
      face: at(FACES, face),
      x: num(x, 1000),
      y: num(y, 1000),
      scale: num(scale, 100),
      rotation: num(rotation, 1000),
      z: num(z, 1),
      font: at(FONTS, font),
      ink: at(INKS, ink),
      ...(slot === -1 ? {} : { slot: at(SLOTS, slot) }),
      text,
    };
  }
  throw new Error(BROKEN);
}

/** The letter as code bytes. The song stays behind: the code has no room for audio. */
export function encodeLetter(letter: LetterDraft): Uint8Array {
  const seal = [indexIn(SEAL_COLORS, letter.seal.color), indexIn(STAMPS, letter.seal.stamp), letter.seal.initials ?? ""];
  const packed = [
    MAGIC,
    VERSION,
    indexIn(TEMPLATES, letter.templateId),
    indexIn(PAPERS, letter.paper),
    indexIn(ENVELOPES, letter.envelopeColor),
    seal,
    letter.recipientName,
    letter.elements.map(packElement),
  ];
  return new TextEncoder().encode(JSON.stringify(packed));
}

function unpack(raw: unknown): LetterDraft {
  if (!Array.isArray(raw) || raw[0] !== MAGIC) throw new Error(NOT_A_LETTER);
  if (raw[1] !== VERSION) throw new Error("这封信来自更新版本的小工具，请更新小红书后再拆");
  const [, , template, paper, envelope, seal, name, elements] = raw;
  if (!Array.isArray(seal) || typeof name !== "string" || !Array.isArray(elements)) throw new Error(BROKEN);
  const initials = typeof seal[2] === "string" && seal[2] ? seal[2] : undefined;
  return {
    templateId: at(TEMPLATES, template),
    paper: at(PAPERS, paper),
    envelopeColor: at(ENVELOPES, envelope),
    seal: { color: at(SEAL_COLORS, seal[0]), stamp: at(STAMPS, seal[1]), ...(initials ? { initials } : {}) },
    recipientName: name,
    elements: elements.map(unpackElement),
    audioUrl: null,
    audioName: null,
  };
}

export function decodeLetter(bytes: Uint8Array): DecodeResult {
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, reason: NOT_A_LETTER };
  }
  let letter: LetterDraft;
  try {
    letter = unpack(raw);
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : BROKEN };
  }
  const checked = letterDraftSchema.safeParse(letter);
  if (!checked.success) return { ok: false, reason: BROKEN };
  return { ok: true, letter: checked.data as LetterDraft };
}
