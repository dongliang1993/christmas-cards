"use client";

import { useState, type Dispatch, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Copy, Trash2 } from "lucide-react";
import { CARD_ASSETS } from "@/lib/cardAssets";
import { PAPER_STOCKS } from "@/lib/card/paperStocks";
import { settle, type ElementShape } from "@/lib/card/elementBounds";
import { slotFont, type EditorAction, type EditorElement, type EditorState } from "@/lib/editor/editorState";
import { LIMITS, PAPER_STOCK_IDS, type FontId, type TextSlot } from "@/lib/letter/model";
import { CARD_TEMPLATES } from "@/lib/templates";
import type { CardTemplateId } from "@/lib/types";
import { nanoid } from "nanoid";
import { StickerTray } from "./StickerTray";
import { MusicUpload } from "./MusicUpload";

export type Tool = "style" | "stickers" | "text" | "paper" | "music";

export const TOOL_LABELS: Record<Tool, string> = { style: "封面", stickers: "贴纸", text: "文字", paper: "纸张", music: "音乐" };

interface Props {
  tool: Tool;
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  /** The slot the font buttons act on: the one last written in. */
  fontSlot: TextSlot;
  onAddSticker(id: string, at?: { clientX: number; clientY: number }): void;
  onTemplate(id: CardTemplateId): void;
  /** A loaded element's size at scale 1, so the sliders keep it on its page. */
  shapeOf(uid: string): ElementShape | null;
}

/** Ready-made blessings: one tap writes it into the body (spec §6.5). */
const BLESSINGS = ["圣诞快乐，愿你被温柔以待。", "Merry Christmas!", "愿所有美好如期而至。"];

/** Font only, no ink (spec §6.3). */
export const SLOT_FONTS: { id: FontId; label: string; style: React.CSSProperties }[] = [
  { id: "hand-zh", label: "手写", style: { fontFamily: "var(--font-hand-zh), Kaiti SC, serif" } },
  { id: "hand-en", label: "English", style: { fontFamily: "var(--font-caveat), cursive", fontStyle: "italic" } },
  { id: "serif", label: "宋体", style: { fontFamily: "Songti SC, STSong, serif" } },
];

const SLOT_LABELS: Record<TextSlot, string> = { greeting: "称呼", body: "正文", signature: "落款" };

/** Font buttons for the slot being written in. They keep the field focused. */
export function FontChips({ slot, current, onPick }: { slot: TextSlot; current: FontId; onPick(font: FontId): void }) {
  return (
    <div role="group" aria-label={`字体 · ${SLOT_LABELS[slot]}`} className="flex gap-1.5">
      {SLOT_FONTS.map((f) => (
        <button
          key={f.id}
          type="button"
          aria-pressed={current === f.id}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(f.id)}
          style={f.style}
          className={`h-9 flex-1 rounded-lg text-sm transition ${current === f.id ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) {
  return (
    <section aria-label={title} className="flex min-h-0 flex-1 flex-col">
      {/* Phones: the lit tool below already says which panel this is. */}
      <header className="hidden px-4 pb-2 pt-4 lg:block">
        <h2 className="text-sm font-semibold text-stone-900">{title}</h2>
        {hint && <p className="mt-0.5 text-[11px] text-stone-400">{hint}</p>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto pt-3 lg:pt-0">{children}</div>
    </section>
  );
}

function StickerProps({ el, dispatch, shapeOf }: { el: EditorElement; dispatch: Dispatch<EditorAction>; shapeOf(uid: string): ElementShape | null }) {
  const deg = Math.round((el.rotation * 180) / Math.PI);
  // Growing or turning near the fold nudges it back onto its page.
  const set = (patch: { scale?: number; rotation?: number }) =>
    dispatch({ type: "transform", uid: el.uid, patch: settle(el, shapeOf(el.uid), patch), record: true });
  return (
    <Section title="贴纸" hint="也可以直接在卡片上拖动、拉角上的手柄">
      {/* Phones: two short rows, so the sheet stays clear of the open card above it. */}
      <div className="space-y-3 px-4 pb-3 lg:space-y-4 lg:pb-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          <label className="block text-xs text-stone-600">
            大小 · {Math.round(el.scale * 100)}%
            <input
              type="range"
              min={LIMITS.minScale}
              max={LIMITS.maxScale}
              step={0.05}
              value={el.scale}
              onChange={(e) => set({ scale: Number(e.target.value) })}
              className="mt-1 w-full accent-stone-900"
            />
          </label>
          <label className="block text-xs text-stone-600">
            旋转 · {deg}°
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={deg}
              onChange={(e) => set({ rotation: (Number(e.target.value) * Math.PI) / 180 })}
              className="mt-1 w-full accent-stone-900"
            />
          </label>
        </div>
        <div className="grid grid-cols-4 gap-2 lg:grid-cols-2">
          <button type="button" onClick={() => dispatch({ type: "layer", uid: el.uid, dir: 1 })} className="flex items-center justify-center gap-1 rounded-lg bg-stone-100 py-2 text-xs text-stone-700 hover:bg-stone-200">
            <ArrowUp className="h-3.5 w-3.5" /> 上移一层
          </button>
          <button type="button" onClick={() => dispatch({ type: "layer", uid: el.uid, dir: -1 })} className="flex items-center justify-center gap-1 rounded-lg bg-stone-100 py-2 text-xs text-stone-700 hover:bg-stone-200">
            <ArrowDown className="h-3.5 w-3.5" /> 下移一层
          </button>
          <button type="button" onClick={() => dispatch({ type: "duplicate", uid: el.uid, newUid: nanoid(8) })} className="flex items-center justify-center gap-1 rounded-lg bg-stone-100 py-2 text-xs text-stone-700 hover:bg-stone-200">
            <Copy className="h-3.5 w-3.5" /> 复制
          </button>
          <button type="button" onClick={() => dispatch({ type: "remove", uid: el.uid })} className="flex items-center justify-center gap-1 rounded-lg py-2 text-xs text-stone-500 hover:bg-red-50 hover:text-red-600">
            <Trash2 className="h-3.5 w-3.5" /> 删除
          </button>
        </div>
      </div>
    </Section>
  );
}

const TEXT_TABS = [
  { id: "font", label: "字体" },
  { id: "phrases", label: "常用语" },
] as const;

/** The text tool: fonts for the slot last written in, or ready-made lines for the body. */
function TextTools({ state, dispatch, slot }: { state: EditorState; dispatch: Dispatch<EditorAction>; slot: TextSlot }) {
  const [tab, setTab] = useState<(typeof TEXT_TABS)[number]["id"]>("font");
  return (
    <div className="px-4 pb-3 lg:pb-4">
      <div role="tablist" aria-label="文字" className="mb-3 flex gap-5">
        {TEXT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`text-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="text-tab-panel"
            // Keep the caret on the card.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setTab(t.id)}
            className={`border-b-2 py-0.5 text-sm transition ${tab === t.id ? "border-stone-900 font-medium text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="text-tab-panel" aria-labelledby={`text-tab-${tab}`}>
        {tab === "font" ? (
          <FontChips slot={slot} current={slotFont(state.draft, slot)} onPick={(font) => dispatch({ type: "set-slot-font", slot, font })} />
        ) : (
          // Phones: one row that scrolls sideways, as tall as the fonts, so switching tabs does not move the sheet.
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-col lg:px-0">
            {BLESSINGS.map((text) => (
              <button
                key={text}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => dispatch({ type: "set-slot-text", slot: "body", text })}
                className="h-9 shrink-0 whitespace-nowrap rounded-lg bg-stone-100 px-4 text-left text-xs text-stone-700 hover:bg-stone-200"
              >
                {text}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Right-hand panel: follows what the sender is doing (spec §13.2). */
export function ContextPanel({ tool, state, dispatch, fontSlot, onAddSticker, onTemplate, shapeOf }: Props) {
  const selected = state.draft.elements.find((e) => e.uid === state.selected) ?? null;
  if (selected?.kind === "sticker") return <StickerProps el={selected} dispatch={dispatch} shapeOf={shapeOf} />;

  const page = state.focusFace === "inside-left" ? "左页" : "右页";
  switch (tool) {
    case "style":
      return (
        <Section title="封面" hint="换封面插画，你写的内容和贴纸会保留">
          {/* Phones: one row of small covers that scrolls sideways, like the sticker tray,
              so the sheet leaves the card its room. The desktop side panel keeps two columns. */}
          <ul className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-2 lg:gap-2 lg:overflow-visible lg:pb-4">
            {CARD_TEMPLATES.map((t) => {
              const active = state.draft.templateId === t.id;
              return (
                <li key={t.id} className="w-20 shrink-0 lg:w-auto">
                  <button
                    type="button"
                    aria-pressed={active}
                    aria-label={t.name || t.id}
                    onClick={() => onTemplate(t.id)}
                    className="group relative block w-full p-1.5"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={CARD_ASSETS[t.id].coverSrc}
                      alt=""
                      className={`aspect-[5/7] w-full rounded-lg object-cover transition ${
                        active
                          ? "ring-2 ring-stone-800 ring-offset-2 ring-offset-white"
                          : "ring-1 ring-stone-200 group-hover:-translate-y-0.5 group-hover:shadow-md"
                      }`}
                    />
                    {active && (
                      <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-stone-800 text-white shadow lg:right-3 lg:top-3 lg:h-5 lg:w-5">
                        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M3.5 8.5l3 3 6-7" />
                        </svg>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      );
    case "stickers":
      return (
        <Section title="贴纸" hint={`点一下放到${page}，或者拖到卡片上`}>
          <StickerTray onTap={(id) => onAddSticker(id)} onDrop={(id, clientX, clientY) => onAddSticker(id, { clientX, clientY })} />
        </Section>
      );
    case "text":
      return (
        <Section title="文字" hint="点卡片上的称呼、正文或落款，直接在纸上写">
          <TextTools state={state} dispatch={dispatch} slot={fontSlot} />
        </Section>
      );
    case "paper":
      return (
        <Section title="纸张" hint="改变内页和纸边的质感">
          {/* Phones: a row of tiles the size of the sticker tray's. The desktop side panel keeps the list. */}
          <ul className="flex gap-2 px-3 pb-3 lg:block lg:space-y-2 lg:px-4 lg:pb-4">
            {PAPER_STOCK_IDS.map((p) => (
              <li key={p}>
                <button
                  type="button"
                  aria-pressed={state.draft.paper === p}
                  onClick={() => dispatch({ type: "set", patch: { paper: p } })}
                  className={`relative flex h-16 w-16 items-end justify-center rounded-xl pb-1.5 text-[11px] leading-none text-stone-800 lg:h-auto lg:w-full lg:items-center lg:justify-start lg:gap-3 lg:p-2 lg:text-left lg:text-sm ${state.draft.paper === p ? "lg:bg-stone-900 lg:text-white" : "lg:hover:bg-stone-100"}`}
                >
                  <span
                    aria-hidden
                    className={`absolute inset-0 rounded-xl ring-inset lg:static lg:h-9 lg:w-9 lg:shrink-0 lg:rounded-lg lg:ring-1 lg:ring-stone-200 ${state.draft.paper === p ? "ring-2 ring-stone-800" : "ring-1 ring-stone-200"}`}
                    style={{
                      backgroundColor: PAPER_STOCKS[p].swatch,
                      backgroundImage: PAPER_STOCKS[p].grain,
                    }}
                  />
                  <span className="relative whitespace-nowrap">{PAPER_STOCKS[p].label}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      );
    case "music":
      return (
        <Section title="音乐">
          <div className="px-4 pb-4">
            <MusicUpload
              audioName={state.draft.audioName}
              audioUrl={state.draft.audioUrl}
              onChange={(audio) => dispatch({ type: "set", patch: { audioUrl: audio?.url ?? null, audioName: audio?.name ?? null } })}
            />
          </div>
        </Section>
      );
  }
}
