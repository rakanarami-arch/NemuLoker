import { readFileSync, statSync } from "node:fs";
import { resolve, dirname } from "node:path";
const required = ["runtime/cv-worker.mjs", "lib/cv-docx.mjs", "lib/cv-zip.mjs", "lib/cv-pdf.mjs", "node_modules/@xmldom/xmldom/package.json", "node_modules/pdfjs-dist/legacy/build/pdf.mjs", "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"];
for (const route of ["api/cv-draft/route", "api/profil/route"]) {
  const path = `.next/server/app/${route}.js.nft.json`;
  const trace = JSON.parse(readFileSync(path, "utf8"));
  const files = new Set(trace.files.map(file => resolve(dirname(path), file)));
  for (const file of required) if (!files.has(resolve(file))) throw Error(`Bundle ${route} kehilangan ${file}.`);
  let size = 0;
  for (const file of files) size += statSync(file).size;
  if (size > 240 * 1024 * 1024) throw Error(`Bundle ${route} terlalu besar untuk deployment.`);
  console.log(`LULUS bundle ${route}: worker, parser, dependency dan aset tersedia (${(size / 1024 / 1024).toFixed(1)} MiB).`);
}
