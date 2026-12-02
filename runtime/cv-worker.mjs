import { parentPort, workerData } from "node:worker_threads";
import { readDocx, writeDocx } from "../lib/cv-docx.mjs";
try {
  let value;
  if (workerData.action === "write") value = writeDocx(workerData.blocks);
  else if (workerData.action === "docx") value = await readDocx(workerData.bytes);
  else if (workerData.action === "pdf") {
    const { readPdf } = await import("../lib/cv-pdf.mjs");
    value = await readPdf(workerData.bytes);
  } else throw Error("Invalid parser action");
  parentPort.postMessage({ ok: true, value });
} catch {
  parentPort.postMessage({ ok: false });
}
