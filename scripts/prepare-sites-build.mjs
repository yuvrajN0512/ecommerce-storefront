#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const index = path.join(dist, "client", "index.html");
const worker = path.join(root, "worker", "index.js");
const hosting = path.join(root, ".openai", "hosting.json");

// The Sites descriptor is local-only: `.openai/` is gitignored because it
// belongs to the prototype host rather than to the store. A checkout without it
// must still build, so its absence skips the handoff step instead of failing
// the whole build. Everything the storefront itself needs is already in
// dist/client by the time this runs.
if (!existsSync(hosting)) {
  console.log("No .openai/hosting.json; skipping the Sites handoff step.");
  process.exit(0);
}

for (const file of [index, worker]) {
  if (!existsSync(file)) throw new Error("Missing Sites build input: " + file);
}

mkdirSync(path.join(dist, "server"), { recursive: true });
mkdirSync(path.join(dist, ".openai"), { recursive: true });
copyFileSync(worker, path.join(dist, "server", "index.js"));
copyFileSync(hosting, path.join(dist, ".openai", "hosting.json"));

console.log("Prepared Sites build: dist/server/index.js and dist/.openai/hosting.json");
