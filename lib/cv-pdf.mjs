import { join } from "node:path";
export async function readPdf(bytes) {
  const populated = value => value instanceof Map ? value.size > 0 : !!value && Object.keys(value).length > 0;
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const root = join(process.cwd(), "node_modules", "pdfjs-dist").replaceAll("\\", "/");
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, useSystemFonts: false,
    useWorkerFetch: false, useWasm: false, stopAtErrors: true, verbosity: 0,
    standardFontDataUrl: root + "/standard_fonts/", cMapUrl: root + "/cmaps/", cMapPacked: true,
  });
  let doc;
  try {
    doc = await task.promise;
    if (doc.numPages > 20 || doc.isPureXfa || populated(await doc.getJSActions()) || populated(await doc.getAttachments())) throw Error("PDF aktif atau terlalu panjang.");
    const blocks = [];
    let total = 0;
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number);
      if (populated(await page.getJSActions())) throw Error("PDF aktif.");
      const content = await page.getTextContent();
      let line = "", lastY;
      const flush = () => {
        const value = line.trim(); line = "";
        if (value) { blocks.push(value); total += value.length; }
        if (blocks.length > 256 || total > 48000 || value.length > 5000) throw Error("CV terlalu panjang.");
      };
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = item.transform?.[5];
        if (line && lastY !== undefined && y !== undefined && Math.abs(y - lastY) > 3) flush();
        if (line && !/\s$/.test(line) && !/^\s/.test(item.str)) line += " ";
        line += item.str; lastY = y;
        if (line.length > 5000) throw Error("CV terlalu panjang.");
        if (item.hasEOL) flush();
      }
      flush(); page.cleanup();
    }
    return { blocks, complete: false };
  } finally { await task.destroy(); }
}
