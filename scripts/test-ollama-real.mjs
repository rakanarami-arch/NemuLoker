import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
import {makeDocx,readCv,DOCX} from "../lib/cv-files.ts";

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot=path.resolve(process.env.NEMU_TEST_APP_ROOT||root);
const origin="http://127.0.0.1:33133";
const output=path.join(root,".env.ollama-e2e",new Date().toISOString().replace(/[:.]/g,"-"));
await fs.mkdir(output,{recursive:true});
const result={startedAt:new Date().toISOString(),model:process.env.OLLAMA_MODEL,appRoot,checks:{},runs:[]};
const original=[
  "Pelamar Uji Rekaan",
  "contoh@example.test",
  "Ringkasan: ingin membantu pekerjaan katalog dan pencatatan barang.",
  "Pendidikan: siswa kelas XI, perkiraan lulus 2027.",
  "Pengalaman kegiatan sekolah tahun 2026",
  "saya bantu cek daftar barang lalu saya masukin datanya ke lembar kerja.",
  "habis itu saya bikin laporan untuk tim panitia sekolah.",
  "Keterampilan: lembar kerja, pencatatan barang, laporan, dan bekerja sama dengan tim.",
  "Ketersediaan: Sabtu pukul 09.00 sampai 12.00.",
];
const headers={Origin:origin};
let server,browser,context,other,fixtureCreated=false;
let serverOutput="";
const check=(name)=>{result.checks[name]=true;console.log("LULUS: "+name)};
async function openEditor(page){
  const panel=page.locator("details").filter({has:page.locator("summary",{hasText:"Perbaiki CV saya"})});
  if(await panel.getAttribute("open")===null)await panel.locator("summary").click();
  return panel;
}
async function downloadDoc(page){
  const pending=page.waitForEvent("download");
  await page.getByRole("button",{name:"Unduh salinan DOCX",exact:true}).click();
  const download=await pending,stream=await download.createReadStream(),chunks=[];
  for await(const chunk of stream)chunks.push(chunk);
  return Buffer.concat(chunks);
}
async function reviewRequest(page,button){
  const began=Date.now();
  const response=page.waitForResponse(r=>r.url()===origin+"/api/cv-review"&&r.request().method()==="POST",{timeout:210000});
  console.log("Memanggil Ollama asli: "+button);
  await page.getByRole("button",{name:button,exact:true}).click();
  const res=await response,body=await res.json();
  result.runs.push({action:button,status:res.status(),seconds:Math.round((Date.now()-began)/1000),error:body.error??null,criteria:body.assessment?.criteria.length,suggestions:body.assessment?.suggestions.length,score:body.assessment?.score,covered:body.assessment?.covered,applicable:body.assessment?.applicable,rubric:body.assessment?.rubric,grades:body.assessment?.criteria.map(({id,grade})=>({id,grade}))});
  await fs.writeFile(path.join(output,"result.json"),JSON.stringify(result,null,2));
  assert.equal(res.status(),200,body.error||"Penilaian tidak berhasil");
  assert.equal(body.assessment.model,process.env.OLLAMA_MODEL);
  assert.equal(body.assessment.criteria.length,15);
  assert.equal(new Set(body.assessment.criteria.map(c=>c.id)).size,15);
  assert.equal(body.assessment.rubric,process.env.NEMU_TEST_EXPECT_RUBRIC||"prd-6.1-v4");
  assert.equal(body.assessment.criteria.find(c=>c.id===13).grade,null,"Teks tidak membuktikan tata letak visual");
  assert.ok(body.assessment.covered<=body.assessment.applicable-5);
  console.log("Ollama selesai dalam "+result.runs.at(-1).seconds+" detik; saran="+body.assessment.suggestions.length);
  return body;
}
try{
  assert.equal(process.env.OLLAMA_NO_CLOUD,"1");
  assert.ok(process.env.OLLAMA_MODEL&&!/cloud|:remote/i.test(process.env.OLLAMA_MODEL));
  const port=Number(process.env.OLLAMA_PORT||11434);
  const tags=await(await fetch(`http://127.0.0.1:${port}/api/tags`,{signal:AbortSignal.timeout(5000)})).json();
  assert.ok(tags.models.some(m=>m.name===process.env.OLLAMA_MODEL));
  check("modelLokalTersedia");
  server=spawn(process.execPath,[path.join(root,"node_modules/next/dist/bin/next"),"start","-H","127.0.0.1","-p","33133"],{cwd:appRoot,windowsHide:true,env:{...process.env,BETTER_AUTH_URL:origin},stdio:["ignore","pipe","pipe"]});
  for(const stream of [server.stdout,server.stderr])stream.on("data",chunk=>{serverOutput=(serverOutput+String(chunk)).slice(-12000)});
  let ready=false;
  for(let i=0;i<80;i++){
    if(server.exitCode!==null)throw Error("Server uji berhenti. Pastikan build produksi tersedia dan port 33133 kosong.");
    try{if((await fetch(origin,{signal:AbortSignal.timeout(2000)})).ok){ready=true;break}}catch{}
    await delay(250);
  }
  assert.ok(ready,"Server uji belum siap");
  const edge=process.env.EDGE_PATH||(process.platform==="win32"?"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe":undefined);
  browser=await chromium.launch({executablePath:edge});
  context=await browser.newContext({baseURL:origin,viewport:{width:390,height:844}});
  other=await browser.newContext({baseURL:origin});
  context.setDefaultTimeout(20000);
  const req=context.request;
  const profile=await req.post("/api/profil",{headers,multipart:{action:"save",age:"17",education:"siswa",first:original[0],email:"contoh@example.test"}});
  assert.equal(profile.status(),200,"Profil uji gagal dibuat");fixtureCreated=true;
  const bytes=await makeDocx(original),hash=createHash("sha256").update(bytes).digest("hex");
  const upload=await req.post("/api/profil",{headers,multipart:{action:"upload",file:{name:"CV-rekaan-uji.docx",mimeType:DOCX,buffer:bytes}}});
  assert.equal(upload.status(),200,"Unggahan uji gagal");
  const page=await context.newPage();await page.goto("/lowongan/demo-01");
  await page.getByLabel(/Saya setuju CV dianalisis/).check();
  const initial=await reviewRequest(page,"Nilai CV untuk posisi ini");
  await page.getByRole("heading",{name:/Kualitas CV untuk/}).waitFor();
  assert.ok(initial.assessment.suggestions.length>=2,"Diperlukan sedikitnya dua saran nyata untuk menguji terima dan lewati.");
  check("penilaianAsli15Kriteria");
  let panel=await openEditor(page);
  const suggestions=initial.assessment.suggestions;
  for(let i=0;i<suggestions.length;i++)await panel.locator("fieldset").nth(i).getByRole("radio",{name:i===0?"Terima":"Lewati",exact:true}).check();
  await page.getByLabel(/Saya telah meninjau seluruh bagian/).check();
  await page.getByRole("button",{name:"Simpan pilihan revisi",exact:true}).click();
  await page.getByText("Draf tersimpan.",{exact:true}).waitFor();
  let saved=await(await req.get("/api/cv-review?posisi=demo-01")).json();assert.equal(saved.revision,1);
  check("drafTersimpan");
  await page.reload();await page.getByRole("heading",{name:/Kualitas CV untuk/}).waitFor();panel=await openEditor(page);
  assert.ok(await panel.locator("fieldset").first().getByRole("radio",{name:"Terima",exact:true}).isChecked());
  assert.ok(await panel.locator("fieldset").nth(1).getByRole("radio",{name:"Lewati",exact:true}).isChecked());
  check("drafPulihSetelahReload");
  let revised=await downloadDoc(page),doc=await readCv(revised,DOCX);
  const expected=[...original];expected[suggestions[0].block]=suggestions[0].proposal;
  assert.deepEqual(doc.blocks,expected);
  check("terimaMengubahBlokDanLewatiTetapAsli");
  const isolation=await other.request.post("/api/cv-export",{headers,data:{id:saved.id,revision:saved.revision,choices:saved.choices,confirmed:true}});
  assert.equal(isolation.status(),401);check("sesiLainDitolak");
  await panel.locator("fieldset").first().getByRole("radio",{name:"Edit",exact:true}).check();
  const manual=suggestions[0].original.replace(/\.$/,"")+".";
  await panel.getByLabel("Teks pilihanmu").fill(manual);
  assert.ok(await page.getByRole("button",{name:"Unduh salinan DOCX",exact:true}).isDisabled());
  check("editMemerlukanKonfirmasiUlang");
  await page.getByLabel(/Saya telah meninjau seluruh bagian/).check();
  await page.getByRole("button",{name:"Simpan pilihan revisi",exact:true}).click();await page.getByText("Draf tersimpan.",{exact:true}).waitFor();
  saved=await(await req.get("/api/cv-review?posisi=demo-01")).json();assert.equal(saved.revision,2);
  revised=await downloadDoc(page);doc=await readCv(revised,DOCX);expected[suggestions[0].block]=manual;
  assert.deepEqual(doc.blocks,expected);check("editDanEksporDOCX");
  await fs.writeFile(path.join(output,"CV-asli-rekaan.docx"),bytes);await fs.writeFile(path.join(output,"CV-revisi-rekaan.docx"),revised);
  await page.getByLabel(/Saya setuju CV dianalisis/).check();
  const rescored=await reviewRequest(page,"Nilai ulang salinan");
  assert.deepEqual(rescored.assessment.blocks,expected);
  assert.equal(rescored.assessment.model,initial.assessment.model);assert.equal(rescored.assessment.rubric,initial.assessment.rubric);
  await page.getByText(/Penilaian sebelumnya/).waitFor();check("nilaiUlangMembacaSalinanRevisi");
  assert.equal(createHash("sha256").update(await(await req.get("/api/profil")).body()).digest("hex"),hash);check("byteCVProfilAsliTidakBerubah");
  page.on("dialog",dialog=>dialog.accept());await page.getByRole("button",{name:"Hapus ulasan",exact:true}).click();await page.getByText("Ulasan dihapus.",{exact:true}).waitFor();
  assert.equal(await(await req.get("/api/cv-review?posisi=demo-01")).json(),null);check("hapusRangkaianUlasan");
  result.passed=true;
}catch(error){result.passed=false;result.failure=error.message;console.error("GAGAL: "+error.message);process.exitCode=1}
finally{
  if(context&&fixtureCreated){try{const erased=await context.request.post("/api/profil",{headers,multipart:{action:"erase"}});assert.equal(erased.status(),200);result.fixtureErased=true}catch{result.fixtureErased=false;process.exitCode=1}}
  await other?.close();await browser?.close();
  if(server&&server.exitCode===null){const closed=new Promise(resolve=>server.once("close",resolve));server.kill();await Promise.race([closed,delay(3000)]);}
  result.finishedAt=new Date().toISOString();await fs.writeFile(path.join(output,"result.json"),JSON.stringify(result,null,2));
  console.log("Hasil: "+path.join(output,"result.json"));
}
