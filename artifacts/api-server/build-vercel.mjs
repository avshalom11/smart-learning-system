// Bundles the Express API into a single ESM file for the Vercel function (api/index.mjs).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const dir = path.dirname(fileURLToPath(import.meta.url));

await build({
  entryPoints: [path.resolve(dir, "src/vercel.ts")],
  outfile: path.resolve(dir, "dist/vercel.mjs"),
  platform: "node",
  target: "node20",
  bundle: true,
  format: "esm",
  logLevel: "info",
  external: ["*.node", "pg-native", "pino-pretty", "bufferutil", "utf-8-validate"],
  banner: {
    js: `import { createRequire as __cr } from 'node:module';
import __p from 'node:path';
import __u from 'node:url';
globalThis.require = __cr(import.meta.url);
globalThis.__filename = __u.fileURLToPath(import.meta.url);
globalThis.__dirname = __p.dirname(globalThis.__filename);`,
  },
});
