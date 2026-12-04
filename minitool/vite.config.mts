/**
 * Offline build of the card maker for the Xiaohongshu mini-tool container.
 *
 * The container only runs classic scripts from inside the zip, compiled for
 * Chrome 61 / ES2017, and blocks fetch. So this builds one IIFE bundle and
 * swaps the few modules that depend on the network or the Next app for
 * offline ones (see OVERRIDES / TRANSFORMS). The web app itself is untouched.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwind from "@tailwindcss/postcss";
import { flattenLayers } from "./build/flattenLayers.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = (p: string) => path.join(root, "src", p);

/** Whole modules replaced by an offline twin. */
const OVERRIDES: Record<string, string> = {
  [src("lib/gpuImages.ts")]: path.join(here, "src/overrides/gpuImages.ts"),
};

/** Exact-text edits to shared modules; the build fails if one stops matching. */
const TRANSFORMS: Record<string, Array<[string, string]>> = {
  // Only the cards whose art ships in the zip.
  [src("lib/templates.ts")]: [
    ["export const CARD_TEMPLATES: CardTemplate[] = [", "export const CARD_TEMPLATES: CardTemplate[] = (["],
    ["];\n\nexport const TEMPLATE_MAP", "] as CardTemplate[]).filter((t) => (__MINITOOL_CARDS__ as string[]).includes(t.id));\n\nexport const TEMPLATE_MAP"],
  ],
  // The container can't pick audio files or reach the upload API.
  [src("components/editor/EditorShell.tsx")]: [
    ['    { id: "music", icon: Music, label: "音乐" },\n', ""],
  ],
};

export const MINITOOL_CARDS = ["winter-moonlight"];

export default {
  root: here,
  publicDir: false,
  resolve: { alias: { "@": path.join(root, "src") } },
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    __MINITOOL_CARDS__: JSON.stringify(MINITOOL_CARDS),
  },
  esbuild: { jsx: "automatic" },
  css: {
    postcss: { plugins: [tailwind({ base: root }), flattenLayers()] },
    lightningcss: { targets: { chrome: 61 << 16, safari: (15 << 16) } },
  },
  plugins: [
    {
      name: "minitool-offline-modules",
      enforce: "pre" as const,
      async resolveId(this: { resolve: Function }, source: string, importer: string | undefined, options: object) {
        const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
        const target = resolved && OVERRIDES[resolved.id];
        return target ?? null;
      },
      transform(code: string, id: string) {
        const edits = TRANSFORMS[id];
        if (!edits) return null;
        return edits.reduce((out, [from, to]) => {
          if (!out.includes(from)) throw new Error(`minitool transform no longer matches ${id}: ${from}`);
          return out.replace(from, to);
        }, code);
      },
    },
  ],
  build: {
    outDir: path.join(root, "out-minitool/dist"),
    // package.mjs clears dist itself (in place, so a running simulator keeps its watch).
    emptyOutDir: false,
    target: ["es2017", "chrome61"],
    cssTarget: ["chrome61"],
    cssMinify: "lightningcss" as const,
    sourcemap: false,
    assetsInlineLimit: 0,
    // Watch mode (watch.mjs): rebuild everything each time. With Rollup's cache, a TSX
    // change skips app.css, so classes new to that file never reach the stylesheet.
    rollupOptions: process.env.MINITOOL_WATCH ? { cache: false } : {},
    lib: {
      entry: path.join(here, "src/main.tsx"),
      formats: ["iife" as const],
      name: "XmasMiniTool",
      fileName: () => "app.js",
      cssFileName: "app",
    },
  },
};
