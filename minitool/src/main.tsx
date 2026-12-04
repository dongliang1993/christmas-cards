import "./app.css";
import { z } from "zod";
import { createRoot } from "react-dom/client";
import { installShims } from "./shims";
import { App } from "./App";
import { applyTopInset } from "./windowInfo";
import type { CardTemplateId } from "@/lib/types";

// The container's CSP forbids new Function; zod v4 would probe for it.
z.config({ jitless: true });
installShims();
void applyTopInset();

const TEMPLATE = (__MINITOOL_CARDS__ as string[])[0] as CardTemplateId;

/** three.js r163+ renders through WebGL2 only. */
function hasWebGL2(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

function showFallback(): void {
  const veil = document.getElementById("site-loading");
  const note = document.getElementById("boot-note");
  if (note) note.textContent = "这台设备暂不支持 3D 贺卡，请升级系统或换一台手机试试。";
  if (veil) veil.classList.add("is-fallback");
}

const mount = document.getElementById("app");
if (!mount || !hasWebGL2()) {
  showFallback();
} else {
  createRoot(mount).render(<App templateId={TEMPLATE} />);
}
