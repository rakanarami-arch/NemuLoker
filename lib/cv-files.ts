import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const PDF = "application/pdf";
export const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export type CvDocument = { blocks: string[]; complete: boolean };
const MAX = 5 * 1024 * 1024;

async function run(command: string, args: string[], input: Uint8Array) {
  return new Promise<Buffer>((resolve, reject) => {
    const child = execFile(
      command,
      args,
      {
        encoding: "buffer",
        windowsHide: true,
        timeout: 10000,
        maxBuffer: 512 * 1024,
      },
      (error, stdout) =>
        error
          ? reject(
              new Error(
                "Berkas gagal dibaca. Simpan ulang sebagai DOCX satu kolom atau PDF berteks.",
              ),
            )
          : resolve(stdout),
    );
    child.stdin?.on("error", () => {}); // Early parser exit is reported by the completion callback.
    child.stdin?.end(input);
  });
}

export async function makeDocx(blocks: string[]) {
  return run(
    "python",
    ["-I", join(process.cwd(), "lib", "cv_docx.py"), "write"],
    Buffer.from(JSON.stringify(blocks)),
  );
}

export async function readCv(
  bytes: Uint8Array,
  mime: string,
): Promise<CvDocument> {
  if (!bytes.length || bytes.length > MAX)
    throw new Error("Pilih PDF atau DOCX hingga 5 MB.");
  const buffer = Buffer.from(bytes);
  if (mime === DOCX && buffer.readUInt16BE(0) === 0x504b) {
    const output = await run(
      "python",
      ["-I", join(process.cwd(), "lib", "cv_docx.py"), "read"],
      buffer,
    );
    return JSON.parse(output.toString("utf8"));
  }
  if (
    mime !== PDF ||
    !buffer.subarray(0, 8).toString("ascii").startsWith("%PDF-") ||
    !buffer.subarray(-1024).includes(Buffer.from("%%EOF"))
  )
    throw new Error("Isi berkas tidak sesuai dengan jenis PDF atau DOCX.");
  if (
    /\/(?:JavaScript|JS|Launch|EmbeddedFile|OpenAction|RichMedia|Encrypt)\b/.test(
      buffer.toString("latin1"),
    )
  )
    throw new Error(
      "Simpan PDF biasa tanpa sandi, lampiran, atau tindakan otomatis.",
    );
  const dir = await mkdtemp(join(tmpdir(), "nemu-cv-"));
  try {
    const path = join(dir, "document.pdf");
    await writeFile(path, buffer, { mode: 0o600 });
    const output = await run(
      "pdftotext",
      ["-enc", "UTF-8", path, "-"],
      Buffer.alloc(0),
    );
    const blocks = output
      .toString("utf8")
      .split(/[\r\n\f]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (
      output.length > 48000 ||
      blocks.length > 256 ||
      blocks.some((s) => s.length > 5000)
    )
      throw new Error("Ringkas CV lalu unggah kembali.");
    // PDF text extraction cannot prove that every visual element has been mapped.
    return { blocks, complete: false };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function validateCv(file: File) {
  if (!file.size || file.size > MAX)
    throw new Error("Pilih PDF atau DOCX hingga 5 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  const mime = ext === "pdf" ? PDF : ext === "docx" ? DOCX : null;
  if (
    !mime ||
    (file.type &&
      file.type !== "application/octet-stream" &&
      file.type !== mime)
  )
    throw new Error("Periksa jenis dan ekstensi berkas PDF atau DOCX.");
  const bytes = Buffer.from(await file.arrayBuffer());
  await readCv(bytes, mime);
  return {
    bytes,
    name: file.name
      .split(/[\\/]/)
      .pop()!
      .replace(/[\x00-\x1f]/g, "")
      .slice(0, 160),
    mime,
  };
}
