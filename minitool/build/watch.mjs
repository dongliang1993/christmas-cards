#!/usr/bin/env node
/**
 * Live loop for the local simulator: one full package build, then Vite
 * rebuilds app.js / app.css in place on every source change. The simulator
 * (`redapp dev --dir out-minitool/dist`) reloads when those files change.
 *
 *   node minitool/build/watch.mjs
 *
 * The dist directory is never deleted while watching, so the simulator keeps
 * its watch. Run package.mjs again before uploading: it rebuilds the zip.
 */
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const first = spawnSync("node", [path.join(root, "minitool/build/package.mjs")], { cwd: root, stdio: "inherit" });
if (first.status !== 0) process.exit(first.status ?? 1);

const vite = spawn(
  path.join(root, "node_modules/.bin/vite"),
  ["build", "-c", "minitool/vite.config.mts", "--watch", "--emptyOutDir=false", "--logLevel", "warn"],
  { cwd: root, stdio: "inherit", env: { ...process.env, MINITOOL_WATCH: "1" } },
);
const stop = () => vite.kill("SIGTERM");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
vite.on("exit", (code) => process.exit(code ?? 0));
