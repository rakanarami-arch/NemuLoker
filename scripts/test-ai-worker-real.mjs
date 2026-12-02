// Synthetic CV only; no database, account, or deployed app is modified.
import {registerHooks} from "node:module";
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {setTimeout as pause} from "node:timers/promises";
registerHooks({resolve(specifier,context,next){
  if(context.parentURL?.includes("/lib/")&&specifier.startsWith("./cv-")&&!/\.[a-z]+$/.test(specifier))return next(specifier+".ts",context);
  return next(specifier,context);
}});
Object.assign(process.env,{NEMU_AI_ENABLED:"1",NEMU_AI_TRANSPORT:"worker",NEMU_AI_WORKER_SECRET:"synthetic-local-test-".repeat(3),OLLAMA_NO_CLOUD:"1",OLLAMA_MODEL:process.env.OLLAMA_MODEL||"qwen3:4b"});
const {aiRelay}=await import("../runtime/ai-relay.mjs");
const {workerRequest}=await import("../runtime/ai-worker-route.mjs");
const {workerClientConfig,processWorkerJob}=await import("../runtime/ai-worker-client.mjs");
const {assessCv,exportCv}=await import("../lib/cv.ts");
const {makeDocx,readCv,DOCX}=await import("../lib/cv-files.ts");
const {previewCv}=await import("../lib/cv-rubric.ts");
const relay=aiRelay(),config=workerClientConfig({...process.env,NEMU_AI_APP_URL:"http://127.0.0.1:39999",OLLAMA_BASE_URL:"http://127.0.0.1:11434"});
const report={startedAt:new Date().toISOString(),status:"running",model:config.model,runs:[]};
const fetchImpl=(url,options={})=>url===config.endpoint?workerRequest(new Request(url,options),process.env,relay):fetch(url,options);
async function review(bytes){
  relay.heartbeat(config.model);let done=false,result,error;const started=Date.now();
  const pending=assessCv(bytes,DOCX,{title:"Asisten pencatatan barang",tasks:"Merekap barang, memperbarui daftar stok menggunakan Excel, dan menyusun laporan barang untuk tim.",portfolioRequired:false},["Pelamar Uji Rekaan"]).then(value=>{result=value},cause=>{error=cause}).finally(()=>{done=true});
  while(!done){if(!await processWorkerJob(config,{fetchImpl}))await pause(50)}await pending;
  if(error)throw error;
  assert.equal(result.criteria.length,15);assert.equal(result.model,config.model);assert.equal(result.criteria.find(item=>item.id===13).grade,null);
  report.runs.push({seconds:Math.round((Date.now()-started)/1000),criteria:result.criteria.length,suggestions:result.suggestions.length,score:result.score});
  console.log("LULUS inferensi asli "+report.runs.length+" melalui worker; "+report.runs.at(-1).seconds+" detik.");return result;
}
try{
  const original=await makeDocx(["Pelamar Uji Rekaan","contoh@example.test","Ringkasan: membantu pencatatan barang dan kegiatan sekolah.","Pendidikan: siswa kelas XI, perkiraan lulus 2027.","Pengalaman kegiatan sekolah tahun 2026","saya bantu cek daftar barang lalu saya masukin datanya ke lembar kerja Excel.","habis itu saya bikin laporan untuk tim panitia sekolah.","Keterampilan: Excel, pencatatan barang, laporan dan kerja sama tim."]);
  const saved=Buffer.from(original),first=await review(original);
  const choices=first.suggestions.map(item=>({block:item.block,action:"accept"}));
  const revised=await exportCv(first,choices,true),parsed=await readCv(revised,DOCX);
  assert.deepEqual(parsed.blocks,previewCv(first,choices,true));assert.deepEqual(original,saved);assert.ok(revised.length);
  await review(revised);relay.disconnect();assert.equal(relay.online(config.model),false);
  Object.assign(report,{status:"passed_real_private_worker",exportDocx:true,originalPreserved:true,rescore:true});
  console.log("LULUS penilaian, revisi, ekspor DOCX, baca ulang, penilaian ulang, dan CV asli tidak berubah.");
}catch(error){report.status="failed";report.error=error.message;console.error("Uji AI privat belum lulus: "+error.message);process.exitCode=1}
finally{report.finishedAt=new Date().toISOString();writeFileSync(".env.ai-worker-real-report.json",JSON.stringify(report,null,2)+"\n");relay.disconnect()}
