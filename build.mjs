// Usage: node build.mjs <srcDir> <outDir>
// Copies a static site and minifies .html/.js/.css. Skips docs and git files.
import fs from "node:fs";
import path from "node:path";
import { transform } from "esbuild";
import { minify } from "html-minifier-terser";

const [src, out] = process.argv.slice(2);
const SKIP = new Set([".git", ".github", "node_modules", "dist", "README.md", "LICENSE",
  "HOW-TO-PUBLISH.md", "HOW-TO-EDIT.txt", ".nojekyll", "package.json", "package-lock.json", "build.mjs"]);

async function minJs(code) { return (await transform(code, { loader: "js", minify: true, charset: "utf8" })).code; }
async function minCss(code) { return (await transform(code, { loader: "css", minify: true, charset: "utf8" })).code; }

let before = 0, after = 0;
async function walk(dir, rel = "") {
  fs.mkdirSync(path.join(out, rel), { recursive: true });
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const s = path.join(dir, e.name), r = path.join(rel, e.name), d = path.join(out, r);
    if (e.isDirectory()) { await walk(s, r); continue; }
    const buf = fs.readFileSync(s); let res = buf;
    const ext = path.extname(e.name).toLowerCase();
    try {
      if (ext === ".js" && !e.name.endsWith(".min.js")) res = await minJs(buf.toString());
      else if (ext === ".css") res = await minCss(buf.toString());
      else if (ext === ".html") res = await minify(buf.toString(), {
        collapseWhitespace: true, conservativeCollapse: true, removeComments: true,
        minifyCSS: true, minifyJS: { module: false, compress: true, mangle: true },
        // keep module scripts working
        processScripts: [],
      });
    } catch (err) { console.warn("kept unminified:", r, String(err).slice(0, 120)); res = buf; }
    fs.writeFileSync(d, res);
    before += buf.length; after += Buffer.byteLength(res);
  }
}
fs.rmSync(out, { recursive: true, force: true });
await walk(src);
console.log(`${src}: ${before} -> ${after} bytes`);
