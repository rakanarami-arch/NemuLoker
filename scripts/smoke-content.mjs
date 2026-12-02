import assert from "node:assert/strict";
const content = {
  "/": /<h1[^>]*>Eksplorasi peluang\./,
  "/beranda": /<h1[^>]*>Pekerjaan impianmu,/,
  "/lowongan": /<h1[^>]*>Temukan pekerjaan yang tepat</,
  "/tersimpan": /<h1[^>]*>Lowongan tersimpan</,
  "/lamaran": /<h1[^>]*>Pantau perjalanan lamaranmu</,
};
export function assertPageContent(pathname, html) {
  assert.ok(html.includes("NemuLoker"), pathname + ": identitas aplikasi tidak ditemukan.");
  assert.ok(!html.includes("Halaman belum dapat dimuat"), pathname + ": aplikasi menampilkan halaman error.");
  if (content[pathname]) assert.match(html, content[pathname], pathname + ": konten utama belum berhasil dimuat.");
}
