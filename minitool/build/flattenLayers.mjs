/**
 * PostCSS plugin lowering Tailwind v4 output for Chrome 61 (the container's
 * oldest WebView), which drops whole rules it can't parse:
 *
 * - `@layer`: unwrapped. Tailwind emits layers in cascade order (theme, base,
 *   components, utilities), so source order keeps the same winners.
 * - single-argument `:where(x)` / `:is(x)` (Chrome 88): replaced by `x`.
 *   Specificity rises slightly for `space-y-*` / `divide-*` children; lists
 *   (`:is(a, b)`) are left alone, those are preflight niceties only.
 */
const WRAPPER = /:(?:where|is)\(/g;

/** Index of the paren closing the one opened just before `start`, or -1. */
function closingParen(s, start) {
  let depth = 1;
  for (let i = start; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

function topLevelComma(s) {
  let depth = 0;
  for (const ch of s) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "," && depth === 0) return true;
  }
  return false;
}

export function unwrapSingle(selector) {
  let out = selector;
  for (let guard = 0; guard < 50; guard++) {
    const matches = Array.from(out.matchAll(WRAPPER));
    const hit = matches
      .map((m) => {
        const open = m.index + m[0].length;
        const close = closingParen(out, open);
        return { m, open, close };
      })
      .find(({ open, close }) => close > 0 && !topLevelComma(out.slice(open, close)));
    if (!hit) return out;
    out = out.slice(0, hit.m.index) + out.slice(hit.open, hit.close) + out.slice(hit.close + 1);
  }
  return out;
}

export function flattenLayers() {
  return {
    postcssPlugin: "minitool-lower-css",
    OnceExit(root) {
      root.walkAtRules("layer", (rule) => {
        if (rule.nodes && rule.nodes.length) rule.replaceWith(rule.nodes);
        else rule.remove();
      });
      root.walkRules((rule) => {
        if (/:(where|is)\(/.test(rule.selector)) rule.selector = unwrapSingle(rule.selector);
      });
    },
  };
}
flattenLayers.postcss = true;
