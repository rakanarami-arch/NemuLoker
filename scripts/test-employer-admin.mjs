import fs from "node:fs/promises";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {randomUUID,randomBytes,createHmac,createHash} from "node:crypto";
import assert from "node:assert/strict";
import {chromium,expect} from "@playwright/test";
import {hashPassword} from "better-auth/crypto";

const root=process.cwd(),appRoot=path.resolve(process.env.NEMU_ADMIN_APP_ROOT||root),origin="http://127.0.0.1:33136";
const folder=path.resolve(process.env.NEMU_ADMIN_REPORT_DIR||path.join(root,".env.employer-verification"));await fs.mkdir(folder,{recursive:true});
const {db,prisma,transaction,disconnect}=await import(pathToFileURL(path.join(appRoot,"runtime/database.mjs")));
const {recordTerms,recordPlacement,recordEmployer}=await import(pathToFileURL(path.join(appRoot,"runtime/catalog.mjs")));
const {employerState}=await import(pathToFileURL(path.join(appRoot,"runtime/employer-state.mjs")));
const report={startedAt:new Date().toISOString(),checks:[],errors:[]};
const companies=[randomUUID(),randomUUID()],jobIds=[],userId=randomUUID(),companyName="Perusahaan rekaan "+companies[0].slice(0,8);
const email=userId+"@example.test",password=randomBytes(24).toString("base64url");
let browser,adminContext,candidate,server,createdProfile=false,before;
const digest=async()=>{
  const hash=createHash("sha256");
  for(const table of ["employers","jobs","employer_verifications","audit_events","job_reviews","job_worksites","job_shift_options","job_shift_windows"]){
    const rows=await db.rows("SELECT * FROM "+table+" ORDER BY id");hash.update(JSON.stringify(rows,(_,v)=>typeof v==="bigint"?String(v):v));
  }
  return hash.digest("hex");
};
function totp(secret){
  const bits=[...secret.toUpperCase()].map(c=>"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5,"0")).join("");
  const key=Buffer.from((bits.match(/.{8}/g)||[]).map(b=>parseInt(b,2))),counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const mac=createHmac("sha1",key).update(counter).digest();return String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0");
}
const passed=name=>{report.checks.push(name);console.log("LULUS: "+name)};
try{
  before=await digest();
  await transaction(async s=>{
    for(const [index,id] of companies.entries()){
      await s.run("INSERT INTO employers VALUES (?,?,1,UTC_TIMESTAMP(3),?)",[id,index?"Perusahaan pembanding "+id.slice(0,8):companyName,"Identitas rekaan untuk uji admin"]);
      await recordEmployer(s,id,"uji","Pemeriksaan rekaan");
    }
    for(const [index,status] of ["published","published","draft","held","closed","published"].entries()){
      const id=randomUUID();jobIds.push(id);
      const details={channel:true,light:true,students:true,diploma:false,min:15,max:null,amount:50000,unit:"sif",experience:null,field:"Administrasi",kind:"Paruh waktu",city:"Kota Bandung",address:"Area demo Alun-Alun Bandung",lat:-6.9175,lng:107.6093,confirmed:true,tasks:"Mencatat buku rekaan",shifts:[[{day:5,start:540,end:720}]],complete:true,portfolioRequired:false};
      await s.run("INSERT INTO jobs VALUES (?,?,?,?,1,UTC_TIMESTAMP(3),DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 14 DAY),?)",[id,index===5?companies[1]:companies[0],"Posisi rekaan "+id.slice(0,8),status,JSON.stringify(details)]);
      await recordTerms(s,id,1,details,"uji","Syarat rekaan");await recordPlacement(s,id,details);
    }
  });
  await prisma.user.create({data:{id:userId,email,name:"Kurator rekaan",emailVerified:true,role:"curator",createdAt:new Date(),updatedAt:new Date(),accountRows:{create:{id:randomUUID(),accountId:userId,providerId:"credential",password:await hashPassword(password),createdAt:new Date(),updatedAt:new Date()}}}});
  const payload={action:"revoke-employer",id:companies[0],employerRevision:(await employerState(db,companies[0])).revision,confirmRevocation:"yes",reason:"Identitas pemberi kerja perlu ditinjau ulang"};
  server=spawn(process.execPath,[createRequire(import.meta.url).resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p","33136"],{cwd:appRoot,windowsHide:true,env:{...process.env,BETTER_AUTH_URL:origin},stdio:"ignore"});
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)throw Error("Server uji berhenti; periksa build dan port 33136");try{if((await fetch(origin,{signal:AbortSignal.timeout(2000)})).ok){ready=true;break}}catch{}await delay(250)}assert.ok(ready,"Server uji belum siap");
  browser=await chromium.launch({executablePath:process.env.EDGE_PATH||(process.platform==="win32"?"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe":undefined)});
  adminContext=await browser.newContext({baseURL:origin,viewport:{width:1280,height:900}});candidate=await browser.newContext({baseURL:origin,viewport:{width:360,height:800}});
  adminContext.setDefaultTimeout(25000);candidate.setDefaultTimeout(25000);
  assert.equal((await candidate.request.post("/api/admin",{headers:{Origin:origin},form:payload})).status(),403);passed("pelamar tanpa sesi kurator tidak dapat mencabut verifikasi");
  const page=await adminContext.newPage();page.on("pageerror",e=>report.errors.push(e.message));
  await page.goto("/admin");await page.getByLabel("Email admin").fill(email);await page.getByLabel("Kata sandi").fill(password);await page.getByRole("button",{name:"Masuk",exact:true}).click();
  await page.getByLabel("Kunci penyiapan").waitFor();
  assert.equal((await page.request.post("/api/admin",{headers:{Origin:origin},form:payload})).status(),403);passed("kata sandi tanpa verifikasi faktor kedua ditolak");
  const secret=await page.getByLabel("Kunci penyiapan").inputValue();await page.getByLabel("Kode pemulihan sudah disimpan secara pribadi").check();await page.getByLabel("Kode autentikator").fill(totp(secret));await page.getByRole("button",{name:"Periksa kode"}).click();
  await expect(page.getByRole("heading",{name:"Ruang kurasi",exact:true})).toBeVisible();
  assert.equal((await page.request.post("/api/admin",{headers:{Origin:"https://example.test"},form:payload})).status(),403);
  assert.equal((await page.request.post("/api/admin",{headers:{Origin:origin},form:{...payload,confirmRevocation:"false"}})).status(),400);
  assert.equal((await page.request.post("/api/admin",{headers:{Origin:origin},form:{...payload,reason:" "}})).status(),400);passed("asal permintaan, alasan dan konfirmasi diperiksa di server");
  const saved=await candidate.request.post("/api/profil",{headers:{Origin:origin},multipart:{action:"save",age:"17",education:"siswa"}});assert.equal(saved.status(),200);createdProfile=true;
  const tab=await candidate.newPage();tab.on("pageerror",e=>report.errors.push(e.message));
  await tab.goto("/lowongan/"+jobIds[0]);await expect(tab.getByRole("button",{name:/Buka formulir resmi/})).toBeVisible();
  const staleVersion=1;
  const panel=page.locator("details:visible").filter({has:page.locator("summary",{hasText:companyName})});await panel.locator("summary").click();
  const reason=panel.getByLabel("Alasan pencabutan dan rujukan pemeriksaan"),confirmation=panel.getByLabel(/Saya memahami bahwa/),button=panel.getByRole("button",{name:"Cabut verifikasi dan tahan lowongan"});
  await reason.fill(payload.reason);await confirmation.check();
  page.once("dialog",dialog=>dialog.dismiss());await button.click();assert.equal((await employerState(db,companies[0])).verified,true);passed("membatalkan dialog konfirmasi tidak mengubah pemberi kerja");
  await panel.locator('input[name="employerRevision"]').evaluate(input=>{input.value="0".repeat(64)});
  page.once("dialog",dialog=>dialog.accept());await button.click();await expect(panel.getByRole("alert")).toContainText("sudah berubah");await expect(reason).toHaveValue(payload.reason);await expect(confirmation).toBeChecked();await expect(panel.getByRole("alert")).toBeFocused();passed("formulir usang ditolak dan isian dipertahankan dengan fokus pada pesan");
  await page.reload();await panel.locator("summary").click();await reason.fill(payload.reason);await confirmation.check();
  await expect(page.locator('section[aria-labelledby="employer-verification-heading"]:visible')).toHaveCount(1);
  await page.locator('section[aria-labelledby="employer-verification-heading"]:visible').screenshot({path:path.join(folder,"admin-desktop.png"),style:'.skip:not(:focus){visibility:hidden}'});
  await page.setViewportSize({width:360,height:800});await reason.focus();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Ada gulir horizontal pada lebar 360 px");
  const size=await button.boundingBox();assert.ok(size.height>=44);assert.equal(await reason.getAttribute("maxlength"),"191");
  await panel.screenshot({path:path.join(folder,"admin-mobile.png"),style:'.skip:not(:focus){visibility:hidden}'});passed("formulir pada 360 px tidak meluap dan tombol memiliki tinggi minimal 44 px");
  page.once("dialog",dialog=>dialog.accept());await button.click();await expect(page).toHaveURL(origin+"/admin?dicabut=1");await expect(page.locator('p[role="status"]:visible').filter({hasText:/Verifikasi pemberi kerja dicabut\. Seluruh/})).toBeVisible();
  assert.equal((await employerState(db,companies[0])).verified,false);
  for(const [index,id] of jobIds.entries()){
    const [job]=await db.rows("SELECT status,version FROM jobs WHERE id=?",[id]);
    assert.equal(job.status,["held","held","draft","held","closed","published"][index]);assert.equal(job.version,index===5?1:2);
  }
  assert.equal((await employerState(db,companies[1])).verified,true);passed("pencabutan melalui UI menahan seluruh lowongan terbit dan tidak mengubah perusahaan lain");
  assert.equal((await db.rows("SELECT id FROM employer_verifications WHERE employerId=? AND verified=0",[companies[0]])).length,1);
  const audits=await db.rows("SELECT a.* FROM audit_events a JOIN jobs j ON j.id=a.jobId WHERE j.employerId=?",[companies[0]]);assert.equal(audits.length,5);assert.ok(audits.every(a=>a.actor===userId&&a.reason===payload.reason));passed("riwayat perusahaan dan audit setiap posisi menyimpan alasan serta aktor");
  await tab.evaluate(()=>window.dispatchEvent(new Event("pageshow")));await expect(tab.getByText("Posisi sedang ditinjau.",{exact:true})).toBeVisible();await expect(tab.getByRole("button",{name:/Buka formulir resmi/})).toHaveCount(0);
  const redirect=await candidate.request.post("/api/posisi/"+jobIds[1]+"/lamar",{headers:{Origin:origin},maxRedirects:0});assert.equal(redirect.status(),303);assert.equal(new URL(redirect.headers().location).pathname,"/lowongan/"+jobIds[1]);
  await tab.goto("/lowongan?q="+encodeURIComponent(companyName));for(const id of jobIds.slice(0,5))assert.equal(await tab.locator('a[href="/lowongan/'+id+'"]').count(),0);passed("tab pelamar lama, pencarian dan POST lamaran mengikuti penahanan terbaru");
  const stalePublish=await page.request.post("/api/admin",{headers:{Origin:origin},form:{action:"review",id:jobIds[0],version:String(staleVersion),status:"published",reason:"Pemeriksaan dari formulir lama",identity:"on",channel:"on",placement:"1",tasks:"Mencatat buku rekaan",min:"15",unit:"sif",kind:"Paruh waktu",shifts:"6 09:00-12:00"}});assert.equal(stalePublish.status(),409);passed("formulir penerbitan dari sebelum pencabutan ditolak");
  const title="Posisi rekaan "+jobIds[0].slice(0,8);
  const jobPanel=page.locator("details:visible").filter({has:page.locator("summary",{hasText:title})});await jobPanel.locator("summary").click();
  await jobPanel.getByLabel("Keputusan").selectOption("published");
  await jobPanel.getByLabel("Identitas pemberi kerja telah diperiksa").check();await jobPanel.getByLabel("Kanal simulasi khusus posisi telah diperiksa").check();
  await jobPanel.getByLabel("Seluruh syarat pekerjaan ringan pilot telah ditinjau").check();await jobPanel.getByLabel("Menerima siswa aktif").check();
  await jobPanel.getByLabel("Alasan dan rujukan pemeriksaan").fill("Identitas, kanal dan syarat telah diperiksa kembali");
  await jobPanel.getByRole("button",{name:"Simpan keputusan"}).click();await expect(page).toHaveURL(origin+"/admin?tersimpan=1");
  assert.equal((await employerState(db,companies[0])).verified,true);assert.equal((await employerState(db,companies[0])).published,1);
  assert.equal((await db.rows("SELECT status FROM jobs WHERE id=?",[jobIds[1]]))[0].status,"held");
  await tab.goto("/lowongan/"+jobIds[0]);await expect(tab.getByRole("button",{name:/Buka formulir resmi/})).toBeVisible();passed("pemeriksaan ulang melalui formulir kurasi hanya menerbitkan posisi yang dipilih");
  await prisma.user.update({where:{id:userId},data:{role:"disabled"}});
  assert.equal((await page.request.post("/api/admin",{headers:{Origin:origin},form:{...payload,id:companies[1],employerRevision:(await employerState(db,companies[1])).revision}})).status(),403);passed("sesi yang peran kuratornya dicabut tidak dapat menjalankan tindakan");
  assert.deepEqual(report.errors,[]);report.passed=true;
}catch(error){report.passed=false;report.error=error.message;process.exitCode=1;console.error("GAGAL: "+error.message)}
finally{
  if(createdProfile&&candidate){try{report.fixtureErased=(await candidate.request.post("/api/profil",{headers:{Origin:origin},multipart:{action:"erase"}})).status()===200}catch{report.fixtureErased=false}}
  await browser?.close();
  if(server&&server.exitCode===null){const closed=new Promise(resolve=>server.once("close",resolve));server.kill();await Promise.race([closed,delay(3000)])}
  try{
    for(const id of companies)await db.run("DELETE FROM employers WHERE id=?",[id]);
    await prisma.user.deleteMany({where:{id:userId}});
    report.originalCatalogUnchanged=before===await digest();assert.ok(report.originalCatalogUnchanged);
    report.remainingFixtureCompanies=Number((await db.rows("SELECT COUNT(*) AS n FROM employers WHERE id IN (?,?)",companies))[0].n);assert.equal(report.remainingFixtureCompanies,0);
    report.databaseCounts={};for(const table of ["search_sessions","profile_cvs","cv_reviews","user","jobs"])report.databaseCounts[table]=Number((await db.rows("SELECT COUNT(*) AS n FROM "+table))[0].n);
    if(createdProfile&&!report.fixtureErased)throw Error("Profil rekaan belum dihapus");
  }catch(error){report.cleanupError=error.message;report.passed=false;process.exitCode=1}
  await disconnect();report.finishedAt=new Date().toISOString();
  await fs.writeFile(path.join(folder,"browser-report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));console.log("Laporan: "+path.join(folder,"browser-report.json"));
}
