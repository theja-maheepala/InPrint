import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
const name = process.argv[2];
const entries = {
  "production-init": "scripts/init-production.ts",
  "production-test": "scripts/tests/production.integration.ts",
  init: "scripts/init-inventory.ts",
  replenish: "scripts/replenish-inventory.ts",
  test: "scripts/tests/inventory.integration.ts",
};
if (!entries[name])
  throw new Error("Usage: stock-tool.mjs init|replenish|test");
const dir = path.resolve(".next/stock-tools");
await mkdir(dir, { recursive: true });
const outfile = path.join(dir, `${name}.mjs`);
await build({
  entryPoints: [entries[name]],
  outfile,
  bundle: true,
  platform: "node",
  packages: "external",
  format: "esm",
  target: "node24",
});
await import(pathToFileURL(outfile).href);
