import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

const result = await esbuild.build({
  entryPoints: [path.join(rootDir, "src", "cubing-vendor.js")],
  outdir: distDir,
  bundle: true,
  format: "esm",
  splitting: true,
  minify: true,
  sourcemap: false,
  target: ["es2020", "safari15"],
  metafile: true,
  logLevel: "info",
});

const outputs = Object.entries(result.metafile.outputs).map(([file, info]) => ({
  file: path.relative(rootDir, file).replace(/\\/g, "/"),
  bytes: info.bytes,
}));

fs.writeFileSync(
  path.join(distDir, "build-manifest.json"),
  JSON.stringify(
    {
      builtAt: new Date().toISOString(),
      cubingVersion: "0.66.1",
      outputs,
    },
    null,
    2
  )
);

console.log("Built rubik/dist:", outputs.length, "files");
