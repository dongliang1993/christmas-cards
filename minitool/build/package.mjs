#!/usr/bin/env node
/**
 * Build the mini-tool zip: bundle with Vite, copy only the assets the shipped
 * cards use, audit, and zip the directory's contents (index.html at the root).
 *
 *   node minitool/build/package.mjs
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const outRoot = path.join(root, "out-minitool");
const dist = path.join(outRoot, "dist");
const zipPath = path.join(outRoot, "xmas-cards-minitool.zip");

/** Keep in step with MINITOOL_CARDS in vite.config.mts. */
const CARDS = ["winter-moonlight"];
const ASSET_DIRS = [...CARDS.map((id) => `cards/${id}`), "stickers/winter"];
const ASSET_FILES = ["brand/loading.svg"];
const ALLOWED = new Set([".html", ".css", ".js", ".json", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".woff", ".woff2"]);

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit" });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed (${r.status})`);
}

function copy(rel) {
  const from = path.join(root, "public/assets", rel);
  const to = path.join(dist, "assets", rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, {
    recursive: true,
    filter: (src) => fs.statSync(src).isDirectory() || ALLOWED.has(path.extname(src).toLowerCase()),
  });
}

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(p) : [p];
  });
}

function checkArtifact() {
  const files = listFiles(dist);
  const problems = files.flatMap((f) => {
    const rel = path.relative(dist, f);
    const ext = path.extname(f).toLowerCase();
    if (!ALLOWED.has(ext)) return [`file type not allowed: ${rel}`];
    if (ext !== ".js" && ext !== ".html") return [];
    const text = fs.readFileSync(f, "utf8");
    const found = [];
    if (/type=["']module["']/.test(text)) found.push("module script");
    if (ext === ".html" && /<script(?![^>]*\bsrc=)[^>]*>/.test(text)) found.push("inline <script>");
    if (/\bhttps?:\/\/[^"'\s]*\.(js|css|woff2?|png|jpe?g|webp)\b/.test(text)) found.push("external asset URL");
    return found.map((p) => `${rel}: ${p}`);
  });
  if (problems.length) throw new Error(`artifact check failed:\n  ${problems.join("\n  ")}`);
}

// Empty dist in place rather than deleting it, so a running simulator keeps watching it.
fs.mkdirSync(dist, { recursive: true });
for (const entry of fs.readdirSync(dist)) fs.rmSync(path.join(dist, entry), { recursive: true, force: true });
fs.rmSync(zipPath, { force: true });
run(path.join(root, "node_modules/.bin/vite"), ["build", "-c", "minitool/vite.config.mts", "--logLevel", "warn"]);
fs.copyFileSync(path.join(root, "minitool/index.html"), path.join(dist, "index.html"));
ASSET_DIRS.forEach(copy);
ASSET_FILES.forEach(copy);
checkArtifact();
run("node", [path.join(process.env.HOME, ".claude-official/skills/minitool-zip-builder/scripts/audit_artifact.mjs"), dist]);
run("sh", ["-c", `cd "${dist}" && zip -qr -X "${zipPath}" . -x '*.DS_Store' '*.map'`]);
run("python3", ["-I", path.join(process.env.HOME, ".claude-official/skills/minitool-zip-builder/scripts/audit_artifact.py"), zipPath]);
console.log(`\nzip: ${zipPath} (${(fs.statSync(zipPath).size / 1048576).toFixed(2)} MiB)`);
