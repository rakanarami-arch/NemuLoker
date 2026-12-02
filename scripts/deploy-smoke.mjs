import assert from "node:assert/strict";
import { assertPageContent } from "./smoke-content.mjs";
const base = new URL(process.argv[2] || process.env.DEPLOY_URL || "http://127.0.0.1:3000");
if (base.pathname !== "/" || base.username || base.password) throw Error("Gunakan origin aplikasi tanpa path atau kredensial.");
for (const pathname of ["/api/health", "/", "/beranda", "/lowongan", "/tersimpan", "/lamaran", "/profil", "/template-cv", "/masuk", "/daftar", "/api/template/siswa-aktif", "/api/template/lulusan-baru"]) {
  const response = await fetch(new URL(pathname, base), { signal: AbortSignal.timeout(20000), redirect: "follow" });
  assert.equal(response.status, 200, pathname + " gagal: " + response.status);
  if (pathname === "/api/health") assert.deepEqual(await response.json(), { status: "ok" });
  else if (pathname.startsWith("/api/template/")) {
    assert.match(response.headers.get("content-type"), /wordprocessingml/);
    assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 2).toString(), "PK");
  } else {
    assert.match(response.headers.get("content-type"), /text\/html/);
    assertPageContent(pathname, await response.text());
  }
  console.log("LULUS " + pathname);
}
const probe = await fetch(new URL("/api/admin", base), { method: "POST", headers: { Origin: base.origin }, signal: AbortSignal.timeout(20000), redirect: "manual" });
assert.ok([401, 403].includes(probe.status), "Admin harus menolak pengunjung tanpa sesi.");
console.log("LULUS admin menolak pengunjung tanpa sesi.");
const guest = await fetch(new URL("/api/guest", base), { method: "POST", headers: { Origin: base.origin, "Content-Type": "application/x-www-form-urlencoded" }, body: "", signal: AbortSignal.timeout(20000), redirect: "manual" });
assert.equal(guest.status, 303, "Tombol guest harus mengalihkan POST ke daftar lowongan.");
assert.equal(guest.headers.get("location"), new URL("/lowongan", base).href, "Tujuan guest harus pada origin production yang sama.");
assert.equal((await guest.arrayBuffer()).byteLength, 0, "Respons redirect guest harus kosong.");
const forbidden = await fetch(new URL("/api/guest", base), { method: "POST", headers: { Origin: "https://invalid.example" }, signal: AbortSignal.timeout(20000), redirect: "manual" });
assert.equal(forbidden.status, 403, "Guest harus menolak POST dari origin berbeda.");
console.log("LULUS POST guest anonim, tujuan redirect dan penolakan origin berbeda; tidak membuat akun atau mengirim email.");
