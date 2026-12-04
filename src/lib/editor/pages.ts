/** The card has two pages: the cover, then the inside spread (spec §13.3). */
export const PAGES = ["cover", "inside"] as const;
export type PageId = (typeof PAGES)[number];

export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 3;
const ZOOM_STEP = 0.2;

export function clampZoom(z: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

export function stepZoom(z: number, dir: 1 | -1): number {
  return clampZoom(Math.round((z + dir * ZOOM_STEP) * 10) / 10);
}
