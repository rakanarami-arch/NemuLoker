import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {createRequire} from "node:module";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { makeDocx, readCv, DOCX } from "../lib/cv-files.ts";
import {compactFixture} from "../tests/cv-model-fixture.ts";
const origin = "http://127.0.0.1:33129";
const original = [
  "Pelamar Rekaan",
  "Merekap daftar barang di lembar kerja.",
  "Mengatur meja panitia.",
  "contoh@example.test",
];
let calls = 0;
const mock = createServer(async (req, res) => {
  try {
    let body = "";
    for await (const chunk of req) body += chunk;
    const envelope = JSON.parse(body),
      data = JSON.parse(envelope.messages[1].content);
    assert.equal(envelope.model, "uji-respons-terkontrol");
    assert.ok(!body.includes("contoh@example.test"));
    assert.ok(!body.includes("Pelamar Rekaan"));
    assert.equal(req.url, "/api/chat");
    const criteria = Array.from({ length: 15 }, (_, i) => ({
      id: i + 1,
      grade: 3,
      block: 1,
      quote: "daftar barang",
      taskQuote: "daftar barang",
      reason: "Contoh kegiatan relevan tercantum.",
      next: "Konfirmasikan penggunaan hasilnya.",
    }));
    const suggestions =
      calls++ === 0
        ? [
            {
              block: 1,
              original: original[1],
              proposal: "Merekap daftar barang menggunakan lembar kerja.",
              reason: "Memperjelas alat yang digunakan.",
            },
            {
              block: 2,
              original: original[2],
              proposal: "Mengatur meja untuk panitia.",
              reason: "Memadatkan kalimat.",
            },
          ]
        : [];
    assert.ok(Object.values(data.bukti).some(b=>b.block==="p1"&&b.text.includes("daftar barang")));
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        message: { content: JSON.stringify(compactFixture({criteria,suggestions},data)) },
      }),
    );
  } catch {
    res.writeHead(422);
    res.end();
  }
});
mock.listen(0, "127.0.0.1");
await once(mock, "listening");
const server = spawn(
  process.execPath,
  [
    createRequire(import.meta.url).resolve("next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "33129",
  ],
  {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      BETTER_AUTH_URL: origin,
      NEMU_AI_ENABLED: "1",
      OLLAMA_BASE_URL: "",
      OLLAMA_MODEL: "uji-respons-terkontrol",
      OLLAMA_NO_CLOUD: "1",
      OLLAMA_PORT: String(mock.address().port),
    },
  },
);
let browser;
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    await delay(250);
    if (server.exitCode !== null) throw Error("Port uji Next tidak tersedia.");
    try {
      if ((await fetch(origin)).ok) {
        ready = true;
        break;
      }
    } catch {}
  }
  assert.ok(ready, "Aplikasi uji belum merespons");
  browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || undefined,
  });
  const ctx = await browser.newContext({ baseURL: origin }),
    other = await browser.newContext({ baseURL: origin });
  const req = ctx.request,
    headers = { Origin: origin };
  const profile = await req.post("/api/profil", {
    headers,
    multipart: {
      action: "save",
      age: "17",
      education: "siswa",
      first: original[0],
    },
  });
  assert.equal(profile.status(), 200);
  const bytes = await makeDocx(original);
  assert.equal(
    (
      await req.post("/api/profil", {
        headers,
        multipart: {
          action: "upload",
          file: { name: "contoh.docx", mimeType: DOCX, buffer: bytes },
        },
      })
    ).status(),
    200,
  );
  const page = await ctx.newPage();
  await page.goto("/lowongan/demo-01");
  await page.getByLabel(/Saya setuju/).check();
  await page.getByRole("button", { name: "Nilai CV untuk posisi ini" }).click();
  await page.getByRole("heading", { name: /Kualitas CV/ }).waitFor();
  await page.getByText("Perbaiki CV saya", { exact: true }).click();
  await page
    .getByRole("radio", { name: "Terima", exact: true })
    .first()
    .check();
  await page.getByRole("radio", { name: "Lewati", exact: true }).last().check();
  await page.getByLabel(/Saya telah meninjau/).check();
  await page.getByRole("button", { name: "Simpan pilihan revisi" }).click();
  await page.getByText("Draf tersimpan.").waitFor();
  const saved = await (await req.get("/api/cv-review?posisi=demo-01")).json();
  assert.equal(saved.revision, 1);
  const payload = {
    id: saved.id,
    revision: 1,
    choices: saved.choices,
    confirmed: true,
  };
  const denial = await other.request.post("/api/cv-export", {
    headers,
    data: payload,
  });
  assert.equal(denial.status(), 401);
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh salinan DOCX" }).click();
  const download = await dl;
  const stream = await download.createReadStream(),
    chunks = [];
  for await (const c of stream) chunks.push(c);
  const doc = await readCv(Buffer.concat(chunks), DOCX);
  assert.equal(
    doc.blocks[1],
    "Merekap daftar barang menggunakan lembar kerja.",
  );
  assert.equal(doc.blocks[2], original[2]);
  await page.getByRole("button", { name: "Nilai ulang salinan" }).click();
  await page.getByText(/Penilaian sebelumnya/).waitFor();
  assert.equal(calls, 2);
  assert.deepEqual(await (await req.get("/api/profil")).body(), bytes);
  const latest=await(await req.get("/api/cv-review?posisi=demo-01")).json();
  const {default:mariadb}=await import("mariadb"),url=new URL(process.env.DATABASE_URL);
  const connection=await mariadb.createConnection({host:url.hostname,port:Number(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:url.pathname.slice(1)});
  try{
    const [fixture]=await connection.query("SELECT jobId,jobVersion,cvVersion FROM cv_reviews WHERE id=?",[latest.id]);
    assert.ok(fixture);
    const changed=await connection.query("UPDATE cv_reviews SET result=JSON_SET(result,'$.assessment.rubric',?) WHERE id=?",["legacy-test",latest.id]);assert.equal(Number(changed.affectedRows),1);
    const old=await(await req.get("/api/cv-review?posisi=demo-01")).json();assert.equal(old.outdated,true);assert.deepEqual(old.assessment.suggestions,[]);assert.equal(old.confirmed,false);
    const obsolete={id:old.id,revision:old.revision,choices:[],confirmed:true};
    assert.equal((await req.post("/api/cv-export",{headers,data:obsolete})).status(),409);
    assert.equal((await req.patch("/api/cv-review",{headers,data:obsolete})).status(),409);
    assert.equal((await req.post("/api/cv-review",{headers,data:{jobId:fixture.jobId,jobVersion:Number(fixture.jobVersion),cvVersion:fixture.cvVersion,consent:true,requestKey:randomUUID(),previousId:old.id,revision:old.revision,choices:[],confirmed:true}})).status(),409);
    assert.equal(calls,2,"Ulasan lama harus ditolak sebelum memanggil model lagi");
    await page.reload();await page.getByText(/Hasil ini memakai aturan penilaian lama/).waitFor();
    const editor=page.locator("details").filter({has:page.locator("summary",{hasText:"Perbaiki CV saya"})});
    if(await editor.getAttribute("open")===null)await editor.locator("summary").click();
    assert.ok(await page.getByRole("button",{name:"Unduh salinan DOCX",exact:true}).isDisabled());
    assert.ok(await page.getByRole("button",{name:"Simpan pilihan revisi",exact:true}).isDisabled());
    page.on("dialog",dialog=>dialog.accept());await page.getByRole("button",{name:"Hapus ulasan",exact:true}).click();await page.getByText("Ulasan dihapus.",{exact:true}).waitFor();
    assert.equal(await(await req.get("/api/cv-review?posisi=demo-01")).json(),null);
    console.log("Ulasan lama: saran disembunyikan, ekspor/revisi/nilai ulang ditolak 409 tanpa panggilan model, penghapusan tetap tersedia.");
  }finally{await connection.end()}
  console.log(
    "F09/F12/F13 HTTP + browser OK: persetujuan, respons model terkontrol, draf v1, isolasi, ekspor, saran dilewati, nilai ulang, byte asli identik.",
  );
  await req.post("/api/profil", { headers, multipart: { action: "erase" } });
} finally {
  if (browser) await browser.close();
  server.kill();
  mock.closeAllConnections();
  mock.close();
}
