import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {registerHooks} from "node:module";
import {cases,jobs} from "./cases.mjs";

const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const args=process.argv.slice(2),value=name=>{const index=args.indexOf(name);return index<0?undefined:args[index+1]};
const source=path.resolve(value("--source")||project);
const selected=value("--cases")?.split(",")||cases.map(c=>c.id);
if(selected.some(id=>!cases.some(c=>c.id===id)))throw Error("ID kasus tidak dikenal");
const label=value("--label")||new Date().toISOString().replace(/[:.]/g,"-");
if(!/^[a-zA-Z0-9-]+$/.test(label))throw Error("Label tidak valid");
const directory=path.join(project,"calibration/results",label);await fs.mkdir(directory,{recursive:true});
const hash=value=>createHash("sha256").update(value).digest("hex");
const datasetHash=hash(JSON.stringify({cases,jobs})),datasetId="nemu-cv-v1-"+datasetHash.slice(0,12);
const hashes=Object.fromEntries(await Promise.all(["lib/cv.ts","lib/cv-model.ts","lib/cv-rubric.ts","lib/cv-files.ts","lib/cv_docx.py"].map(async name=>[name,hash(await fs.readFile(path.join(source,name)))])));
try{hashes["lib/cv-suggestions.ts"]=hash(await fs.readFile(path.join(source,"lib/cv-suggestions.ts")))}catch(error){if(error.code!=="ENOENT")throw error}
if(process.env.OLLAMA_NO_CLOUD!=="1"||!process.env.OLLAMA_MODEL||/cloud|:remote/i.test(process.env.OLLAMA_MODEL))throw Error("Siapkan model Ollama lokal terlebih dahulu");
const port=Number(process.env.OLLAMA_PORT||11434);
const tags=await(await fetch(`http://127.0.0.1:${port}/api/tags`,{signal:AbortSignal.timeout(5000)})).json();
const model=tags.models?.find(m=>m.name===process.env.OLLAMA_MODEL);if(!model)throw Error("Model lokal belum tersedia");
const filename=path.join(directory,"run.json");let report;
try{report=JSON.parse(await fs.readFile(filename,"utf8"));if(report.datasetHash!==datasetHash||JSON.stringify(report.sourceHashes)!==JSON.stringify(hashes)||report.modelDigest!==model.digest)throw Error("Versi dataset, model atau kode berbeda. Gunakan label baru.")}catch(error){if(error.code!=="ENOENT")throw error;report={datasetId,datasetHash,sourceHashes:hashes,model:process.env.OLLAMA_MODEL,modelDigest:model.digest,startedAt:new Date().toISOString(),cases:[]}}
const hooks=registerHooks({resolve(specifier,context,next){if(/\/lib\/cv(?:-[a-z]+)?\.ts$/.test(context.parentURL||"")&&specifier.startsWith("./cv-"))return next(specifier+".ts",context);return next(specifier,context)}});
const realFetch=globalThis.fetch;let metrics,wire;
globalThis.fetch=async(url,options)=>{
  if(String(url)!==`http://127.0.0.1:${port}/api/chat`)throw Error("Audit menolak pengambilan URL di luar endpoint model lokal");
  const response=await realFetch(url,options),envelope=await response.clone().json();
  wire={request:JSON.parse(options.body),response:envelope.message?.content};
  metrics=Object.fromEntries(["done_reason","load_duration","prompt_eval_count","eval_count","eval_duration"].map(key=>[key,envelope[key]]));return response;
};
const save=()=>fs.writeFile(filename,JSON.stringify(report,null,2)+"\n");
try{
  const {assessCv}=await import(pathToFileURL(path.join(source,"lib/cv.ts")));
  const {makeDocx,DOCX}=await import(pathToFileURL(path.join(source,"lib/cv-files.ts")));
  for(const id of selected){
    if(report.cases.some(c=>c.id===id&&c.status==="ready")){console.log(id+": hasil versi sama tersedia; dilewati");continue}
    const example=cases.find(c=>c.id===id);const bytes=await makeDocx(example.blocks),before=hash(bytes),start=performance.now();metrics=undefined;wire=undefined;
    console.log(id+": menilai CV rekaan memakai "+report.model);
    let record;
    try{const assessment=await assessCv(bytes,DOCX,jobs[example.job],example.identifiers);if(assessment.criteria.length!==15||hash(bytes)!==before)throw Error("Hasil atau byte sumber tidak sesuai");record={id,status:"ready",seconds:Math.round((performance.now()-start)/10)/100,assessment,metrics,sourceUnchanged:true};console.log(id+": selesai, skor "+assessment.score+", "+record.seconds+" detik")}
    catch(error){record={id,status:"failed",seconds:Math.round((performance.now()-start)/10)/100,error:error.message,diagnostic:error.cause?.issues?.map(issue=>({path:issue.path,code:issue.code}))??error.cause?.message,metrics};console.log(id+": gagal; rincian disimpan pada laporan")}
    if(wire){try{record.auditCandidates={allowed:JSON.parse(wire.request.messages[1].content).bolehDiperbaiki,suggestions:JSON.parse(wire.response).suggestions}}catch{record.auditCandidatesUnavailable=true}}
    if(args.includes("--diagnostics")&&wire)await fs.writeFile(path.join(directory,id+".wire.json"),JSON.stringify(wire,null,2));
    report.cases=report.cases.filter(c=>c.id!==id);report.cases.push(record);await save();
  }
  report.completedAt=new Date().toISOString();report.humanCalibration="pending";await save();
  if(report.cases.some(c=>c.status==="failed"))process.exitCode=1;
}finally{globalThis.fetch=realFetch;hooks.deregister()}
console.log("Hasil audit AI: "+filename);
