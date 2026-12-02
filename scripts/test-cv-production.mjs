import assert from "node:assert/strict";
import { readCv, DOCX, PDF } from "../lib/cv-files.ts";

const base = new URL(process.argv[2] || "https://nemu-loker.vercel.app");
if (!(["https:"].includes(base.protocol) || base.hostname === "127.0.0.1") || base.pathname !== "/" || base.username || base.password)
  throw Error("Gunakan origin aplikasi tanpa kredensial atau path.");
const origin = base.origin;
const blocks = ["Pelamar Uji Hosting", "Proyek sekolah sintetis untuk menguji dokumen.", "Merapikan data kegiatan rekaan."];
const fetchAt = (path, options = {}) => fetch(new URL(path, base), { ...options, signal: options.signal ?? AbortSignal.timeout(30000), redirect: "manual" });
let cookie;
async function profile(action, file) {
  const form = new FormData(); form.set("action", action); form.set("asal", "/profil");
  if (file) form.set("file", file);
  return fetchAt("/api/profil", { method: "POST", headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) }, body: form });
}
function pdfFixture() {
  const text="BT /F1 12 Tf 20 150 Td (Pelamar Uji Hosting) Tj 0 -18 Td (Proyek sintetis) Tj ET";
  const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",`<< /Length ${text.length} >>\nstream\n${text}\nendstream`,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let file="%PDF-1.4\n"; const offsets=[0];
  objects.forEach((value,index)=>{offsets.push(Buffer.byteLength(file));file+=`${index+1} 0 obj\n${value}\nendobj\n`});
  const start=Buffer.byteLength(file);
  return Buffer.from(file+"xref\n0 6\n0000000000 65535 f \n"+offsets.slice(1).map(offset=>String(offset).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
}

console.log("Uji CV memakai satu sesi guest baru dan data sintetis; sesi tersebut dihapus setelah tes.");
try {
  const draft = await fetchAt("/api/cv-draft", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ blocks }) });
  assert.equal(draft.status, 200, "Pembuatan DOCX pada hosting gagal.");
  const bytes = Buffer.from(await draft.arrayBuffer());
  assert.deepEqual((await readCv(bytes, DOCX)).blocks, blocks);
  console.log("LULUS buat dan baca DOCX pada hosting.");
  const uploaded = await profile("upload", new File([bytes], "uji-hosting.docx", { type: DOCX }));
  assert.equal(uploaded.status, 200, "Unggah DOCX gagal.");
  cookie = uploaded.headers.getSetCookie().find(value => value.startsWith("nemu_pelamar="))?.split(";")[0];
  assert.ok(cookie, "Sesi guest uji belum tersedia.");
  const download = await fetchAt("/api/profil", { headers: { Cookie: cookie } });
  assert.equal(download.status, 200);
  assert.ok(Buffer.from(await download.arrayBuffer()).equals(bytes), "Lampiran DOCX asli berubah.");
  assert.equal((await fetchAt("/api/profil")).status, 401, "Lampiran harus privat.");
  console.log("LULUS unggah, unduh identik dan kepemilikan lampiran.");
  assert.equal((await profile("upload", new File(["PK-corrupt"], "rusak.docx", { type: DOCX }))).status, 400);
  const kept = await fetchAt("/api/profil", { headers: { Cookie: cookie } });
  assert.ok(Buffer.from(await kept.arrayBuffer()).equals(bytes), "Penggantian gagal harus mempertahankan lampiran asli.");
  const pdf = pdfFixture();
  const replaced = await profile("upload", new File([pdf], "uji-hosting.pdf", { type: PDF }));
  assert.equal(replaced.status, 200, "Parser PDF hosting gagal.");
  const latest = await fetchAt("/api/profil", { headers: { Cookie: cookie } });
  assert.ok(Buffer.from(await latest.arrayBuffer()).equals(pdf));
  console.log("LULUS penolakan DOCX rusak, pemeliharaan asli dan penggantian dengan PDF berteks.");
  const cron = await fetchAt("/api/internal/maintenance");
  assert.equal(cron.status, 401, "Endpoint maintenance harus memerlukan secret.");
  console.log("LULUS maintenance menolak pengunjung tanpa secret.");
  if (process.env.CRON_SECRET) {
    const authorized = await fetchAt("/api/internal/maintenance", { headers: { Authorization: "Bearer " + process.env.CRON_SECRET }, signal: AbortSignal.timeout(60000) });
    assert.equal(authorized.status, 200, "Maintenance terotorisasi gagal pada database hosting.");
    assert.deepEqual(await authorized.json(), { status: "ok" });
    console.log("LULUS maintenance terotorisasi berjalan pada database hosting.");
  }
} finally {
  if (cookie) {
    const erased = await profile("erase");
    assert.equal(erased.status, 200, "Sesi uji belum berhasil dibersihkan.");
    assert.equal((await fetchAt("/api/profil", { headers: { Cookie: cookie } })).status, 401);
    console.log("LULUS sesi guest dan lampiran sintetis dihapus.");
  }
}
