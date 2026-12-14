// Copies the OCR engine + English data into public/ocr so scanned-resume import works offline (no CDN).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url), out = "public/ocr";
const dir = (pkg) => path.dirname(req.resolve(pkg + "/package.json"));
fs.mkdirSync(out + "/core", { recursive: true });
fs.mkdirSync(out + "/lang", { recursive: true });
fs.copyFileSync(path.join(dir("tesseract.js"), "dist/worker.min.js"), out + "/worker.min.js");
const core = dir("tesseract.js-core");
for (const f of fs.readdirSync(core)) if (/^tesseract-core.*-lstm\.wasm\.js$/.test(f)) fs.copyFileSync(path.join(core, f), path.join(out, "core", f));
fs.copyFileSync(path.join(dir("@tesseract.js-data/eng"), "4.0.0_best_int/eng.traineddata.gz"), out + "/lang/eng.traineddata.gz");
console.log("OCR files ready in public/ocr");
