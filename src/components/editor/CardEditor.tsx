"use client";

import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from "react";
import { ChristmasCard3D, type CardHandle, type CardPick } from "@/components/ChristmasCard3D";
import { displayElements, slotFont, slotText, toLetterDraft, type EditorAction, type EditorElement, type EditorState } from "@/lib/editor/editorState";
import { slotAt, TEXT_SLOTS } from "@/lib/card/slots";
import { pinchTransform, type Point } from "@/lib/editor/gestures";
import { scaleAcross, shiftAcross } from "@/lib/card/elementBounds";
import { EDITOR_FRAME } from "@/lib/cardStage";
import type { PageId } from "@/lib/editor/pages";
import { panView, pinchView, zoomViewAt, type CanvasView } from "@/lib/editor/view";
import type { Face, PaperStock, TextSlot } from "@/lib/letter/model";
import { SelectionOverlay } from "./SelectionOverlay";
import { SlotEditor } from "./SlotEditor";
import { useSettleGlide } from "./useSettleGlide";

interface Props {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  paper?: PaperStock;
  page: PageId;
  view: CanvasView;
  onView: React.Dispatch<SetStateAction<CanvasView>>;
  /** Preview: the card exactly as the recipient sees it, no editing. */
  preview: boolean;
  /** The style picker shows the cover only: a tap must not open the card. */
  locked?: boolean;
  onPage(page: PageId): void;
  card: RefObject<CardHandle | null>;
  /** The text slot being written in, if any (spec §6.2). */
  editingSlot?: TextSlot | null;
  onEditSlot?(slot: TextSlot | null): void;
}

/** The slot a tap lands on: its drawn text, its grey hint, or its empty box. */
function slotOfPick(elements: EditorElement[], pick: CardPick): TextSlot | null {
  if (pick.uid) {
    const el = elements.find((e) => e.uid === pick.uid);
    if (el?.kind === "sticker") return null;
    if (el?.kind === "text" && el.slot) return el.slot;
    const hint = /^hint-(greeting|body|signature)$/.exec(pick.uid);
    if (hint) return hint[1] as TextSlot;
  }
  return slotAt(pick.face, pick.x, pick.y);
}

/** A finger that moves less than this is a tap, px. */
const TAP_SLOP = 8;
/** Trackpad pinch: wheel delta to zoom factor. */
const WHEEL_ZOOM = 0.01;

type Gesture =
  /** A finger is down but has not shown yet whether it taps, drags or is the first of two. */
  | { kind: "press"; from: Point; pick: CardPick | null; tap: boolean }
  /** One finger (or the mouse) drags the zoomed card about. */
  | { kind: "pan"; last: Point }
  /** Two fingers on the canvas: zoom and drag the whole card. */
  | { kind: "view"; start: { a: Point; b: Point }; from: CanvasView }
  | {
      kind: "drag";
      uid: string;
      /** The page it is on now: a drag can carry it across the fold. */
      face: Face;
      /** Element centre minus the grab point, in that page's fractions. */
      grab: Point;
      scale: number;
      recorded: boolean;
    }
  | {
      kind: "pinch";
      uid: string;
      face: Face;
      start: { a: Point; b: Point };
      startMid: CardPick | null;
      from: { x: number; y: number; scale: number; rotation: number };
      recorded: boolean;
    };

/**
 * The card is the canvas (spec §4.3, §13): pick, drag, pinch and handles act
 * on the 3D pages directly. Tapping an element on either page edits it.
 * Two fingers zoom the canvas, unless one already holds the selected element;
 * zoomed in, one finger anywhere but on an element drags the card about.
 */
export function CardEditor({ state, dispatch, paper, page, view, onView, preview, locked = false, onPage, card, editingSlot = null, onEditSlot }: Props) {
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const editing = page === "inside" && !preview;
  const selected = editing ? (state.draft.elements.find((e) => e.uid === state.selected) ?? null) : null;
  const zoomed = view.zoom > 1;
  const byUid = (uid: string): EditorElement | undefined => state.draft.elements.find((e) => e.uid === uid);
  const move = (uid: string, patch: Partial<Pick<EditorElement, "face" | "x" | "y" | "scale" | "rotation">>, record: boolean) =>
    dispatch({ type: "transform", uid, patch, record });
  // Gestures move freely, over the fold too, drawn over the paper so the other
  // page cannot hide them; on release it glides onto its page and is put back.
  const lift = (uid: string | null) => card.current?.lift(uid);
  const putDown = useCallback(() => card.current?.lift(null), [card]);
  const { glide, stop: stopGlide } = useSettleGlide(card, dispatch, putDown);
  const release = (uid: string, moved: boolean) => (moved ? glide(uid) : putDown());

  // Trackpad: pinch zooms at the cursor, two-finger scroll drags the zoomed card.
  // Not a React handler: those are passive, and the page itself must not zoom.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = el.getBoundingClientRect();
      const at = { x: e.clientX - box.left, y: e.clientY - box.top };
      onView((v) => (e.ctrlKey ? zoomViewAt(v, Math.exp(-e.deltaY * WHEEL_ZOOM), at, box) : panView(v, -e.deltaX, -e.deltaY, box)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onView]);

  /** Act on what was pressed: write in a slot, take hold of an element, or let go of it. */
  const act = (pick: CardPick | null) => {
    gesture.current = null;
    if (!editing) {
      // On the cover a tap opens the card to the inside pages — unless the
      // style picker is up, where the cover must stay closed.
      if (page === "cover" && !preview && !locked) onPage("inside");
      return;
    }
    const slot = pick && onEditSlot ? slotOfPick(state.draft.elements, pick) : null;
    if (slot) {
      dispatch({ type: "select", uid: null });
      onEditSlot?.(slot);
      return;
    }
    if (editingSlot) onEditSlot?.(null);
    if (!pick?.uid) {
      dispatch({ type: "select", uid: null });
      if (pick) dispatch({ type: "focus-face", face: pick.face });
      return;
    }
    const el = byUid(pick.uid);
    dispatch({ type: "select", uid: pick.uid });
    if (!el) return;
    gesture.current = {
      kind: "drag",
      uid: el.uid,
      face: el.face,
      grab: { x: el.x - pick.x, y: el.y - pick.y },
      scale: el.scale,
      recorded: false,
    };
    lift(el.uid);
  };

  const startTwoFingers = () => {
    const [a, b] = [...pointers.current.values()];
    const g = gesture.current;
    const el = g?.kind === "drag" ? byUid(g.uid) : undefined;
    if (!el) {
      gesture.current = { kind: "view", start: { a, b }, from: view };
      return;
    }
    gesture.current = {
      kind: "pinch",
      uid: el.uid,
      face: el.face,
      start: { a, b },
      startMid: card.current?.pick((a.x + b.x) / 2, (a.y + b.y) / 2) ?? null,
      from: { x: el.x, y: el.y, scale: el.scale, rotation: el.rotation },
      recorded: false,
    };
    lift(el.uid);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const touch = e.pointerType === "touch";
    const writing = Boolean((e.target as HTMLElement).closest("[data-slot-editor]"));
    if (!touch && (writing || (!editing && !zoomed))) {
      if (!writing) act(null);
      return;
    }
    const at = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, at);
    if ((editing || zoomed) && !writing) e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size > 2) return;
    stopGlide();
    putDown();
    if (pointers.current.size === 2) {
      startTwoFingers();
      return;
    }
    const pick = editing && !writing ? (card.current?.pick(at.x, at.y) ?? null) : null;
    // A finger may be the first of two, so it only acts once it taps or drags;
    // on the selected element it takes hold at once, and a second finger scales that.
    // The mouse has no second finger to wait for, but may be about to drag the zoomed card.
    const mouseActs = !touch && (!zoomed || Boolean(pick && (pick.uid || slotOfPick(state.draft.elements, pick))));
    if (mouseActs || (selected && pick?.uid === selected.uid)) act(pick);
    else gesture.current = { kind: "press", from: at, pick, tap: !writing };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.current?.kind === "press") {
      const { from, pick } = gesture.current;
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < TAP_SLOP) return;
      gesture.current = { ...gesture.current, tap: false };
      // Moving off with an element under the finger drags it; from anywhere else, the zoomed card.
      if (pick?.uid && byUid(pick.uid) && !slotOfPick(state.draft.elements, pick)) act(pick);
      else if (zoomed) gesture.current = { kind: "pan", last: { x: e.clientX, y: e.clientY } };
    }
    const g = gesture.current;
    if (!g || g.kind === "press") return;
    if (g.kind === "pan") {
      const box = root.current?.getBoundingClientRect();
      if (!box) return;
      const dx = e.clientX - g.last.x;
      const dy = e.clientY - g.last.y;
      gesture.current = { kind: "pan", last: { x: e.clientX, y: e.clientY } };
      onView((v) => panView(v, dx, dy, box));
      return;
    }
    if (g.kind === "view") {
      const [a, b] = [...pointers.current.values()];
      const box = root.current?.getBoundingClientRect();
      if (!a || !b || !box) return;
      const local = (p: Point): Point => ({ x: p.x - box.left, y: p.y - box.top });
      onView(pinchView(g.from, { a: local(g.start.a), b: local(g.start.b) }, { a: local(a), b: local(b) }, box));
      return;
    }
    if (g.kind === "drag") {
      const at = card.current?.pick(e.clientX, e.clientY);
      const el = byUid(g.uid);
      if (!at || !el) return;
      const across = at.face !== g.face;
      if (across) {
        // Over the other page: carry it there at the same size on the paper.
        g.grab = shiftAcross(g.grab, g.face, at.face);
        g.scale = scaleAcross(g.scale, g.face, at.face);
        g.face = at.face;
      }
      const pos = { x: at.x + g.grab.x, y: at.y + g.grab.y };
      move(g.uid, { ...pos, ...(g.face === el.face ? {} : { face: g.face, scale: g.scale }) }, !g.recorded);
      g.recorded = true;
      return;
    }
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return;
    const t = pinchTransform(g.start, { a, b });
    const mid = card.current?.pick((a.x + b.x) / 2, (a.y + b.y) / 2);
    const shift = mid && g.startMid && mid.face === g.face ? { x: mid.x - g.startMid.x, y: mid.y - g.startMid.y } : { x: 0, y: 0 };
    move(g.uid, { scale: g.from.scale * t.scale, rotation: g.from.rotation + t.rotation, x: g.from.x + shift.x, y: g.from.y + shift.y }, !g.recorded);
    g.recorded = true;
  };

  const endPointer = (e: React.PointerEvent, cancelled: boolean) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (g?.kind === "press") {
      if (g.tap && !cancelled) act(g.pick);
      putDown();
      gesture.current = null;
      return;
    }
    if (g?.kind === "view") {
      // The finger that stays goes on dragging the card.
      const [rest] = [...pointers.current.values()];
      if (pointers.current.size < 2) gesture.current = rest ? { kind: "pan", last: rest } : null;
      return;
    }
    if (g?.kind === "pan") {
      if (pointers.current.size === 0) gesture.current = null;
      return;
    }
    if (pointers.current.size === 0 || g?.kind === "pinch") {
      if (g) release(g.uid, g.recorded);
      gesture.current = null;
    }
  };
  const onPointerUp = (e: React.PointerEvent) => endPointer(e, false);
  const onPointerCancel = (e: React.PointerEvent) => endPointer(e, true);

  return (
    <div
      ref={root}
      // Clipped: zoomed in, the slots' text reaches past the canvas. (clip, not hidden: the caret must not scroll it.)
      className="relative h-full w-full touch-none select-none overflow-clip"
      // Keep focus where it is (e.g. a text field in the side panel).
      onMouseDown={(e) => {
        if (!(e.target as HTMLElement).closest("[data-slot-editor]")) e.preventDefault();
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      style={{ cursor: zoomed ? "grab" : page === "cover" && !preview ? (locked ? "grab" : "pointer") : "default" }}
    >
      <ChristmasCard3D
        templateId={state.draft.templateId}
        message=""
        signature=""
        isOpen={page === "inside"}
        isPaused={false}
        // A working surface: the card is simply there, no fly-in each time the editor opens.
        flyIn={false}
        // While editing, the slots are written by the page itself (SlotEditor) so
        // clicking into one changes nothing on screen; the card draws them only
        // in preview and for the recipient.
        elements={
          preview
            ? toLetterDraft(state.draft).elements
            : editing
              ? state.draft.elements.filter((el) => !(el.kind === "text" && el.slot))
              : displayElements(state.draft)
        }
        paper={paper}
        frame={EDITOR_FRAME}
        view={view}
        // The style picker shows the cover only: drag to turn it, but with no
        // onToggleOpen a tap cannot open it (the cover's own sparkles still play).
        // Zoomed in, a drag moves the card instead of turning it.
        interactive={locked && page === "cover" && !preview && !zoomed}
        handleRef={card}
      />
      {/* Writing on the card: just the page and the caret. */}
      {editing &&
        onEditSlot &&
        TEXT_SLOTS.map((slot) => (
          <SlotEditor
            key={slot}
            card={card}
            slot={slot}
            active={editingSlot === slot}
            text={slotText(state.draft, slot)}
            font={slotFont(state.draft, slot)}
            onChange={(text) => dispatch({ type: "set-slot-text", slot, text })}
            onDone={() => onEditSlot(null)}
          />
        ))}
      {selected && (
        <SelectionOverlay
          card={card}
          uid={selected.uid}
          current={{ scale: selected.scale, rotation: selected.rotation }}
          onTransform={(patch, record) => move(selected.uid, patch, record)}
          onGrab={() => {
            stopGlide();
            lift(selected.uid);
          }}
          onRelease={(moved) => release(selected.uid, moved)}
          onDelete={() => dispatch({ type: "remove", uid: selected.uid })}
        />
      )}
    </div>
  );
}
