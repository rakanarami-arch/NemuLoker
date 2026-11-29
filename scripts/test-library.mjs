import fs from "node:fs/promises";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {chromium,expect} from "@playwright/test";
const root=process.cwd(),appRoot=path.resolve(process.env.NEMU_LIBRARY_APP_ROOT||root),origin="http://127.0.0.1:33137";
const folder=path.resolve(process.env.NEMU_LIBRARY_REPORT_DIR||path.join(root,".env.library-verification"));await fs.mkdir(folder,{recursive:true});
const {db,disconnect}=await import(pathToFileURL(path.join(appRoot,"runtime/database.mjs")));
const report={startedAt:new Date().toISOString(),checks:[],errors:[]},owners=new Set();
let browser,server;const contexts=[];
const passed=name=>{report.checks.push(name);console.log("LULUS: "+name)};
async function profile(context){
  assert.equal((await context.request.post("/api/profil",{headers:{Origin:origin},multipart:{action:"save",age:"17",education:"siswa"}})).status(),200);
  const cookie=(await context.cookies()).find(row=>row.name==="nemu_pelamar");const id=createHash("sha256").update(cookie.value).digest("hex");owners.add(id);return id;
}
const state=async context=>{const response=await context.request.get("/api/library");assert.equal(response.status(),200);assert.match(response.headers()["cache-control"],/private/);assert.match(response.headers()["cache-control"],/no-store/);return response.json()};
async function post(context,change,snapshot){snapshot??=await state(context);return context.request.post("/api/library",{headers:{Origin:origin},data:{...change,scope:snapshot.scope,revision:snapshot.revision}})}
try{
  server=spawn(process.execPath,[createRequire(import.meta.url).resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p","33137"],{cwd:appRoot,windowsHide:true,env:{...process.env,BETTER_AUTH_URL:origin},stdio:"ignore"});
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)throw Error("Server uji berhenti; periksa build dan port 33137");try{if((await fetch(origin,{signal:AbortSignal.timeout(2000)})).ok){ready=true;break}}catch{}await delay(250)}assert.ok(ready,"Server belum siap");
  browser=await chromium.launch({executablePath:process.env.EDGE_PATH||(process.platform==="win32"?"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe":undefined)});
  const make=async()=>{const context=await browser.newContext({baseURL:origin,viewport:{width:360,height:800}});context.setDefaultTimeout(20000);contexts.push(context);return context};
  const a=await make(),b=await make(),anonymous=await make();
  const anon=await state(anonymous);assert.equal(anon.active,false);assert.deepEqual(anon.saved,[]);assert.equal((await anonymous.cookies()).length,0);
  assert.equal((await post(anonymous,{action:"save",id:"demo-01",saved:true},{scope:"0".repeat(64),revision:0})).status(),401);passed("GET tanpa sesi tidak membuat sesi dan perubahan tanpa pemilik ditolak");
  const ownerA=await profile(a);await profile(b);
  const page=await a.newPage();page.on("pageerror",error=>report.errors.push(error.message));
  await page.goto("/lowongan/demo-01");const save=page.getByRole("button",{name:"Simpan lowongan",exact:true}).first();await expect(save).toBeEnabled();await save.click();await expect(page.getByRole("button",{name:"Hapus lowongan dari simpanan",exact:true}).first()).toHaveAttribute("aria-pressed","true");
  await page.reload();await expect(page.getByRole("button",{name:"Hapus lowongan dari simpanan",exact:true}).first()).toBeEnabled();assert.equal((await state(a)).saved.length,1);
  await page.close();const tab=await a.newPage();tab.on("pageerror",error=>report.errors.push(error.message));await tab.goto("/tersimpan");await expect(tab.getByRole("heading",{name:"1 peluang untuk langkah berikutnya"})).toBeVisible();assert.deepEqual((await state(b)).saved,[]);passed("simpan lewat UI bertahan setelah reload dan tutup tab, sesi lain tetap kosong");
  await tab.goto("/lowongan/demo-01");await expect(tab.getByRole("button",{name:"Catat di lamaran saya"})).toBeEnabled();await tab.getByRole("button",{name:"Catat di lamaran saya"}).click();await expect(tab.getByText("Posisi ditambahkan ke catatan lamaranmu.")).toBeVisible();
  await tab.goto("/lamaran");const status=tab.getByRole("combobox",{name:/Status catatan/});await expect(status).toHaveValue("Disiapkan");await status.selectOption("Dikirim");await expect(tab.getByText("Status catatan diperbarui.",{exact:true})).toBeVisible();await tab.reload();await expect(status).toHaveValue("Dikirim");passed("catatan dan status manual tersimpan serta pulih setelah reload");
  await tab.goto("/tersimpan");await expect(tab.getByRole("heading",{name:"1 peluang untuk langkah berikutnya"})).toBeVisible();
  const another=await a.newPage();another.on("pageerror",error=>report.errors.push(error.message));await another.goto("/lowongan/demo-02");await expect(another.getByRole("button",{name:"Simpan lowongan",exact:true}).first()).toBeEnabled();await another.getByRole("button",{name:"Simpan lowongan",exact:true}).first().click();await expect(another.getByRole("button",{name:"Hapus lowongan dari simpanan",exact:true}).first()).toBeEnabled();
  await tab.bringToFront();await tab.evaluate(()=>window.dispatchEvent(new Event("pageshow")));await expect(tab.getByRole("heading",{name:"2 peluang untuk langkah berikutnya"})).toBeVisible();passed("tab dengan cookie sesi yang sama menyegarkan simpanan terbaru");
  const original=await state(a),race=await Promise.all([post(a,{action:"status",id:"demo-01",status:"Wawancara"},original),post(a,{action:"status",id:"demo-01",status:"Ditinjau"},original)]);assert.deepEqual(race.map(response=>response.status()).sort(),[200,409]);assert.equal((await state(a)).revision,original.revision+1);passed("dua permintaan dengan revisi sama menghasilkan satu perubahan dan satu konflik");
  const foreign=await state(b),latest=await state(a);
  assert.equal((await post(b,{action:"status",id:"demo-01",status:"Dikirim"})).status(),404);
  assert.equal((await post(b,{action:"save",id:"demo-01",saved:false},latest)).status(),409);
  assert.equal((await b.request.post("/api/library",{headers:{Origin:origin},data:{action:"record",id:"demo-01",scope:foreign.scope,revision:foreign.revision,sessionId:ownerA}})).status(),400);
  assert.deepEqual((await state(b)).journey,[]);passed("scope dan ID sesi palsu tidak membaca atau mengubah catatan pemilik lain");
  assert.equal((await a.request.post("/api/library",{headers:{Origin:"https://example.test"},data:{action:"record",id:"demo-01",scope:latest.scope,revision:latest.revision}})).status(),403);
  assert.equal((await post(a,{action:"status",id:"demo-01",status:"Status palsu"})).status(),400);
  assert.equal((await a.request.post("/api/library",{headers:{Origin:origin,"Content-Type":"application/json"},data:"{"})).status(),400);
  assert.equal((await post(a,{action:"import",saved:Array.from({length:201},()=>({id:"demo-01",date:"2026-01-01T00:00:00.000Z"})),journey:[]})).status(),400);
  assert.equal((await post(a,{action:"save",id:"x".repeat(140000),saved:true})).status(),413);passed("origin, JSON, status, ukuran badan dan jumlah impor divalidasi");
  await tab.route("**/api/library",async route=>route.request().method()==="GET"?route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Simpanan belum dapat dimuat. Coba lagi."})}):route.continue());
  await tab.goto("/tersimpan");await expect(tab.locator('p[role="alert"]')).toContainText("belum dapat dimuat");await expect(tab.locator("article.job-card")).toHaveCount(0);
  await tab.unroute("**/api/library");await tab.getByRole("button",{name:"Coba muat simpanan"}).click();await expect(tab.getByRole("heading",{name:"2 peluang untuk langkah berikutnya"})).toBeVisible();passed("gagal memuat menampilkan pemulihan dan tidak menyamar sebagai simpanan kosong");
  const beforeFailure=await state(a);
  await tab.route("**/api/library",route=>route.request().method()==="POST"?route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Perubahan belum tersimpan (uji)."})}):route.continue());
  await tab.getByRole("button",{name:"Hapus lowongan dari simpanan",exact:true}).first().click();await expect(tab.getByText(/Perubahan belum tersimpan \(uji\)/)).toBeVisible();assert.deepEqual(await state(a),beforeFailure);assert.ok((await tab.locator("article.job-card").first().locator("h2").boundingBox()).width>=100,"Pesan kesalahan menyempitkan judul kartu");await tab.unroute("**/api/library");passed("gagal menyimpan tidak menghapus kartu, menyempitkan judul, atau mengubah keadaan server");
  const date="2026-01-01T00:00:00.000Z",oldStatus=(await state(a)).journey[0].status;
  await tab.evaluate(({date})=>{sessionStorage.setItem("nemu-saved",JSON.stringify([{id:"demo-03",date},{id:"tidak-ada",date}]));sessionStorage.setItem("nemu-journey",JSON.stringify([{id:"demo-01",date,status:"Disiapkan"}]));window.dispatchEvent(new Event("nemu-library-legacy"))},{date});
  const importer=tab.getByRole("button",{name:"Pindahkan data lama dari tab ini"});await expect(importer).toBeEnabled();
  const rawBefore=await tab.evaluate(()=>[sessionStorage.getItem("nemu-saved"),sessionStorage.getItem("nemu-journey")]);
  await tab.route("**/api/library",route=>route.request().method()==="POST"?route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Impor belum tersimpan (uji)."})}):route.continue());
  await importer.click();await expect(tab.getByText("Impor belum tersimpan (uji).",{exact:true})).toBeVisible();assert.deepEqual(await tab.evaluate(()=>[sessionStorage.getItem("nemu-saved"),sessionStorage.getItem("nemu-journey")]),rawBefore);await tab.unroute("**/api/library");
  await importer.click();await expect(tab.getByText(/Lowongan yang tidak tersedia tetap disimpan/)).toBeVisible();
  const legacy=await tab.evaluate(()=>({saved:JSON.parse(sessionStorage.getItem("nemu-saved")),journey:sessionStorage.getItem("nemu-journey")}));assert.deepEqual(legacy.saved,[{id:"tidak-ada",date}]);assert.equal(legacy.journey,null);assert.equal((await state(a)).journey[0].status,oldStatus);passed("impor gagal mempertahankan salinan; impor berhasil hanya membersihkan ID yang diakui dan mempertahankan status server");
  await tab.evaluate(({date})=>{sessionStorage.setItem("nemu-saved",JSON.stringify([{id:"demo-03",date}]));window.dispatchEvent(new Event("nemu-library-legacy"))},{date});
  await tab.route("**/api/library",async route=>{
    if(route.request().method()!=="POST"){await route.continue();return}
    const response=await route.fetch();await tab.evaluate(({date})=>sessionStorage.setItem("nemu-saved",JSON.stringify([{id:"demo-03",date},{id:"demo-04",date}])),{date});await route.fulfill({response});
  });
  await importer.click();await expect(tab.getByText("Data lama sudah dipindahkan ke simpanan sesi ini.",{exact:true})).toBeVisible();assert.equal((await tab.evaluate(()=>JSON.parse(sessionStorage.getItem("nemu-saved")))).length,2);await tab.unroute("**/api/library");passed("perubahan salinan browser saat impor berlangsung tidak tertimpa pembersihan");
  await tab.screenshot({path:path.join(folder,"saved-mobile.png"),fullPage:true,style:'.skip:not(:focus){visibility:hidden}'});assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tab.goto("/lamaran");await expect(tab.getByRole("combobox",{name:/Status catatan/})).toBeVisible();await tab.screenshot({path:path.join(folder,"journal-mobile.png"),fullPage:true});assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  tab.once("dialog",dialog=>dialog.dismiss());await tab.getByRole("button",{name:/Hapus catatan /}).click();assert.equal((await state(a)).journey.length,1);
  tab.once("dialog",dialog=>dialog.accept());await tab.getByRole("button",{name:/Hapus catatan /}).click();await expect(tab.getByText("Catatan dihapus.",{exact:true})).toBeVisible();assert.deepEqual((await state(a)).journey,[]);passed("tampilan 360 px, filter status, serta batal dan konfirmasi penghapusan catatan bekerja");
  await post(a,{action:"record",id:"demo-01"});
  const oldScope=await state(a);await tab.goto("/profil");await expect(tab.getByRole("button",{name:"Hapus profil beserta CV",exact:true})).toBeEnabled();tab.once("dialog",dialog=>dialog.accept());await tab.getByRole("button",{name:"Hapus profil beserta CV",exact:true}).click();await expect(tab).toHaveURL(origin+"/lowongan");assert.deepEqual(await tab.evaluate(()=>[sessionStorage.getItem("nemu-saved"),sessionStorage.getItem("nemu-journey")]),[null,null]);
  for(const table of ["saved_jobs","application_journal","applicant_libraries"])assert.equal(Number((await db.rows("SELECT COUNT(*) AS n FROM "+table+" WHERE sessionId=?",[ownerA]))[0].n),0);
  assert.equal((await state(a)).active,false);await another.bringToFront();await another.evaluate(()=>window.dispatchEvent(new Event("pageshow")));await expect(another.getByRole("button",{name:"Simpan lowongan",exact:true}).first()).toBeEnabled();await profile(a);assert.deepEqual((await state(a)).saved,[]);assert.equal((await post(a,{action:"save",id:"demo-01",saved:true},oldScope)).status(),409);passed("hapus profil lewat UI membersihkan server dan salinan lama, tab lain disegarkan, scope lama ditolak pada sesi baru");
  const expired=await make(),expiredId=await profile(expired);await post(expired,{action:"save",id:"demo-01",saved:true});const previous=await state(expired);
  await db.run("UPDATE search_sessions SET expiresAt=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 MINUTE) WHERE id=?",[expiredId]);assert.equal((await state(expired)).active,false);assert.equal((await post(expired,{action:"save",id:"demo-02",saved:true},previous)).status(),401);passed("sesi kedaluwarsa langsung kehilangan akses walaupun baris belum dibersihkan");
  assert.deepEqual(report.errors,[]);report.passed=true;
}catch(error){report.passed=false;report.error=error.message;process.exitCode=1;console.error("GAGAL: "+error.message)}
finally{
  await browser?.close();if(server&&server.exitCode===null){const closed=new Promise(resolve=>server.once("close",resolve));server.kill();await Promise.race([closed,delay(3000)])}
  try{for(const id of owners)await db.run("DELETE FROM search_sessions WHERE id=?",[id]);report.fixtureErased=true;for(const table of ["saved_jobs","application_journal","applicant_libraries"])for(const id of owners)assert.equal(Number((await db.rows("SELECT COUNT(*) AS n FROM "+table+" WHERE sessionId=?",[id]))[0].n),0)}catch(error){report.cleanupError=error.message;report.passed=false;process.exitCode=1}
  await disconnect();report.finishedAt=new Date().toISOString();await fs.writeFile(path.join(folder,"browser-report.json"),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
