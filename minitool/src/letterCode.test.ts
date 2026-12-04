import { describe, expect, it } from "vitest";
import { ENVELOPE_COLORS, PAPER_STOCK_IDS, SEAL_COLORS, STAMP_IDS, STICKER_IDS, type LetterDraft } from "@/lib/letter/model";
import { decodeLetter, encodeLetter, LETTER_CODE_MAX_BYTES } from "./letterCode";

const draft: LetterDraft = {
  templateId: "winter-moonlight",
  paper: "kraft",
  envelopeColor: "sage",
  seal: { color: "gold", stamp: "initials", initials: "XY" },
  recipientName: "小雪",
  elements: [
    { kind: "text", slot: "greeting", text: "小雪", font: "hand-zh", ink: "black", face: "inside-right", x: 0.2, y: 0.1, scale: 1, rotation: 0, z: 0 },
    { kind: "text", slot: "body", text: "圣诞快乐，愿你被温柔以待。", font: "serif", ink: "red", face: "inside-right", x: 0.5, y: 0.45, scale: 1.25, rotation: -0.1, z: 1 },
    { kind: "sticker", stickerId: "bell", face: "inside-left", x: 0.333, y: 0.789, scale: 0.8, rotation: 0.5236, z: 2 },
  ],
  audioUrl: null,
  audioName: null,
};

describe("letter code", () => {
  it("round-trips a letter, placements to three decimals", () => {
    const decoded = decodeLetter(encodeLetter(draft));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.letter.recipientName).toBe("小雪");
    expect(decoded.letter.seal).toEqual(draft.seal);
    expect(decoded.letter.paper).toBe("kraft");
    expect(decoded.letter.elements).toHaveLength(3);
    const sticker = decoded.letter.elements[2];
    expect(sticker).toMatchObject({ kind: "sticker", stickerId: "bell", face: "inside-left", z: 2 });
    expect(sticker.x).toBeCloseTo(0.333, 3);
    expect(sticker.rotation).toBeCloseTo(0.5236, 3);
    expect(decoded.letter.elements[1]).toMatchObject({ kind: "text", slot: "body", font: "serif", ink: "red", text: "圣诞快乐，愿你被温柔以待。" });
  });

  it("keeps a typical letter well inside the code's budget", () => {
    expect(encodeLetter(draft).length).toBeLessThan(400);
  });

  it("drops the song: audio never travels in the code", () => {
    const withAudio = { ...draft, audioUrl: "/api/audio/abc", audioName: "song.mp3" };
    const decoded = decodeLetter(encodeLetter(withAudio));
    expect(decoded.ok && decoded.letter.audioUrl).toBe(null);
  });

  it("rejects bytes that are not a letter code", () => {
    expect(decodeLetter(new TextEncoder().encode("https://example.com")).ok).toBe(false);
    expect(decodeLetter(new Uint8Array([1, 2, 3])).ok).toBe(false);
  });

  it("rejects a code whose letter breaks the letter rules", () => {
    const bad = { ...draft, recipientName: "" };
    expect(decodeLetter(encodeLetter(bad)).ok).toBe(false);
  });

  it("can carry every sticker, paper, envelope and seal the editor offers", () => {
    const stickers = STICKER_IDS.map((stickerId, i) => ({ kind: "sticker" as const, stickerId, face: "inside-left" as const, x: 0.5, y: 0.5, scale: 1, rotation: 0, z: i }));
    for (const paper of PAPER_STOCK_IDS)
      for (const envelopeColor of ENVELOPE_COLORS)
        for (const color of SEAL_COLORS)
          for (const stamp of STAMP_IDS) {
            const seal = stamp === "initials" ? { color, stamp, initials: "A" } : { color, stamp };
            const letter = { ...draft, paper, envelopeColor, seal, elements: stickers };
            expect(decodeLetter(encodeLetter(letter)).ok).toBe(true);
          }
  });

  it("exposes a byte budget the poster's QR can carry", () => {
    expect(LETTER_CODE_MAX_BYTES).toBeGreaterThan(400);
    expect(LETTER_CODE_MAX_BYTES).toBeLessThanOrEqual(1200);
  });
});
