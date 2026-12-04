/**
 * Keep the page clear of the status bar and the container's top buttons
 * (the capsule, or back / me / share in the older container). Sets
 * --content-top on <html>; CSS falls back to the safe-area inset.
 */
interface Rect {
  bottom: number;
  width: number;
  height: number;
}

interface WindowInfo {
  safeArea?: { top: number };
  menuButtons?: { capsule?: Rect | null; back?: Rect | null; me?: Rect | null; share?: Rect | null };
}

const GAP_PX = 6;

const visible = (r: Rect | null | undefined): r is Rect => !!r && r.width > 0 && r.height > 0;

export function contentTop(info: WindowInfo): number {
  const buttons = info.menuButtons || {};
  const rects = visible(buttons.capsule) ? [buttons.capsule] : [buttons.back, buttons.me, buttons.share].filter(visible);
  const top = rects.reduce((max, r) => Math.max(max, r.bottom), (info.safeArea && info.safeArea.top) || 0);
  return top > 0 ? top + GAP_PX : 0;
}

export async function applyTopInset(): Promise<void> {
  const mt = (window.xhs && window.xhs.miniTool) as { getWindowInfo?(): Promise<WindowInfo> } | undefined;
  if (!mt || typeof mt.getWindowInfo !== "function") return;
  try {
    const top = contentTop(await mt.getWindowInfo());
    if (top > 0) document.documentElement.style.setProperty("--content-top", `${top}px`);
  } catch {
    // Older clients: the safe-area fallback in CSS still applies.
  }
}
