import { pinchTransform, type Point } from "./gestures";
import { clampZoom } from "./pages";

/** How the canvas is magnified: a plain zoom of the fitted picture, then a shift in px. */
export interface CanvasView {
  zoom: number;
  x: number;
  y: number;
}

export interface CanvasSize {
  width: number;
  height: number;
}

/** The whole card, centred. */
export const FITTED_VIEW: CanvasView = { zoom: 1, x: 0, y: 0 };

/** Keep the canvas covered by the picture; at 1× or less that means centred. */
function clampPan(view: CanvasView, size: CanvasSize): CanvasView {
  const spare = Math.max(0, view.zoom - 1) / 2;
  const clamp = (v: number, max: number) => Math.min(max, Math.max(-max, v));
  return { zoom: view.zoom, x: clamp(view.x, spare * size.width), y: clamp(view.y, spare * size.height) };
}

/** Zoom to `zoom`, carrying what lies under `from` to `to` (px from the canvas's top left). */
function zoomCarrying(view: CanvasView, zoom: number, from: Point, to: Point, size: CanvasSize): CanvasView {
  const cx = size.width / 2;
  const cy = size.height / 2;
  // Gestures stop at the fitted card; only the buttons go smaller than that.
  const z = Math.max(Math.min(1, view.zoom), clampZoom(zoom));
  const k = z / view.zoom;
  return clampPan({ zoom: z, x: to.x - cx - (from.x - cx - view.x) * k, y: to.y - cy - (from.y - cy - view.y) * k }, size);
}

/** Two fingers on the canvas: spread to zoom, move together to drag. */
export function pinchView(from: CanvasView, start: { a: Point; b: Point }, now: { a: Point; b: Point }, size: CanvasSize): CanvasView {
  const t = pinchTransform(start, now);
  const mid = { x: (start.a.x + start.b.x) / 2, y: (start.a.y + start.b.y) / 2 };
  return zoomCarrying(from, from.zoom * t.scale, mid, { x: mid.x + t.dx, y: mid.y + t.dy }, size);
}

/** Zoom by `factor` around a point (trackpad pinch). */
export function zoomViewAt(view: CanvasView, factor: number, at: Point, size: CanvasSize): CanvasView {
  return zoomCarrying(view, view.zoom * factor, at, at, size);
}

export function panView(view: CanvasView, dx: number, dy: number, size: CanvasSize): CanvasView {
  return clampPan({ zoom: view.zoom, x: view.x + dx, y: view.y + dy }, size);
}
