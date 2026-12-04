/**
 * Container shims, installed before any app module runs.
 *
 * - Paths: the app writes "/assets/..."; inside the zip they must be relative.
 *   Rewritten where an image actually loads, so cache keys keep their paths.
 * - fetch: blocked by the container. The two JSON manifests the app reads are
 *   bundled and answered locally; anything else fails like an offline network,
 *   which every caller already treats as "not available" (sound effects).
 */
import stickerManifest from "../../public/assets/stickers/winter/manifest.json";
import moonlightBaked from "../../public/assets/cards/winter-moonlight/baked/manifest.json";

const BUNDLED_JSON: Record<string, unknown> = {
  "/assets/stickers/winter/manifest.json": stickerManifest,
  "/assets/cards/winter-moonlight/baked/manifest.json": moonlightBaked,
};

export function toPackagePath(src: string): string {
  return src.charAt(0) === "/" && src.charAt(1) !== "/" ? `.${src}` : src;
}

function patchImageSrc(): void {
  const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  if (!desc || !desc.set || !desc.get) return;
  const { get, set } = desc;
  Object.defineProperty(HTMLImageElement.prototype, "src", {
    configurable: true,
    enumerable: desc.enumerable,
    get() {
      return get.call(this);
    },
    set(value: string) {
      set.call(this, toPackagePath(String(value)));
    },
  });
}

function offlineFetch(input: RequestInfo | URL): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
  const body = BUNDLED_JSON[url];
  if (body === undefined) return Promise.reject(new TypeError(`offline: ${url}`));
  return Promise.resolve(
    new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } }),
  );
}

export function installShims(): void {
  patchImageSrc();
  window.fetch = offlineFetch as typeof window.fetch;
}
