import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {datasetId,datasetHash,csv,parseCsv} from "./core.mjs";
import {cases} from "./cases.mjs";
const columns=["dataset_id","case_id","suggestion_hash","original","proposal","fact_status","reason"];
const originalCell=(value,expected)=>value===expected||(/^[=+@-]/.test(expected)&&value==="'"+expected);
export function candidateRun(run,wires){
  const copy=structuredClone(run);copy.candidateOnly=true;
  for(const record of copy.cases){
    if(record.status!=="ready")continue;
    const example=cases.find(c=>c.id===record.id),wire=wires[record.id];
    if(!example||(!wire&&!record.auditCandidates))throw Error("Kandidat tidak tersedia; ulangi kasus dengan --diagnostics");
    const allowed=record.auditCandidates?.allowed??JSON.parse(wire.request.messages[1].content).bolehDiperbaiki;
    const raw=record.auditCandidates?.suggestions??JSON.parse(wire.response).suggestions,seen=new Set();
    record.assessment.suggestions=raw.flatMap(item=>{
      if(typeof item.block!=="string"||!/^p\d+$/.test(item.block)||!allowed.includes(item.block)||typeof item.proposal!=="string")throw Error("Rujukan kandidat tidak sesuai fixture");
      const block=Number(item.block.slice(1)),original=example.blocks[block];if(!original)throw Error("Paragraf kandidat tidak tersedia");
      const identity=JSON.stringify([block,item.proposal]);if(seen.has(identity))return [];seen.add(identity);
      return [{...item,block,original}];
    });
  }
  return copy;
}
export function suggestionRows(run){
  if(run.datasetHash!==datasetHash)throw Error("Versi dataset berbeda");
  return run.cases.filter(c=>c.status==="ready").flatMap(c=>c.assessment.suggestions.map(s=>({caseId:c.id,original:s.original,proposal:s.proposal,hash:createHash("sha256").update(JSON.stringify([run.candidateOnly?"candidate":"displayed",run.modelDigest,c.assessment.rubric,c.id,s.block,s.original,s.proposal])).digest("hex")})));
}
export function suggestionTemplate(run){return csv([columns,...suggestionRows(run).map(s=>[datasetId,s.caseId,s.hash,s.original,s.proposal,"",""])])}
export function parseSuggestionReview(text,run,reviewer){
  const [header,...rows]=parseCsv(text),expected=suggestionRows(run),records={};
  if(!header||columns.some(c=>!header.includes(c))||new Set(header).size!==header.length)throw Error("Kolom pemeriksaan saran tidak sesuai");
  const seen=new Set();
  for(const row of rows){
    if(row.length!==header.length)throw Error("Jumlah kolom pemeriksaan saran tidak sesuai");
    const item=Object.fromEntries(header.map((name,i)=>[name,row[i]])),source=expected.find(s=>s.hash===item.suggestion_hash);
    if(item.dataset_id!==datasetId||!source||source.caseId!==item.case_id||!originalCell(item.original,source.original)||!originalCell(item.proposal,source.proposal))throw Error("Versi atau teks saran berubah");
    if(seen.has(source.hash))throw Error("Saran ganda pada penilaian manusia");seen.add(source.hash);
    if(!item.fact_status.trim())continue;
    if(!["didukung","menambah_fakta","perlu_konfirmasi"].includes(item.fact_status.trim())||!item.reason.trim())throw Error("Status fakta atau alasan penilai belum sesuai");
    records[source.hash]={caseId:source.caseId,status:item.fact_status.trim(),reason:item.reason.trim()};
  }
  return {reviewer,records,filled:Object.keys(records).length,expected:expected.length,complete:Object.keys(records).length===expected.length};
}
export function compareSuggestionReviews(run,reviews){
  if(reviews.length>2||new Set(reviews.map(r=>r.reviewer)).size!==reviews.length)throw Error("Alias penilai harus berbeda");
  const all=suggestionRows(run);let joint=0,agree=0;
  if(reviews.length===2)for(const source of all){const a=reviews[0].records[source.hash],b=reviews[1].records[source.hash];if(a&&b){joint++;if(a.status===b.status)agree++}}
  return {status:all.length===0?"nothing_to_review":reviews.length===2&&reviews.every(r=>r.complete)?"comparison_ready":"awaiting_human",subject:run.candidateOnly?"raw_candidates_not_for_export":"displayed_suggestions",accuracyApproved:false,suggestions:all.length,
    reviewers:reviews.map(r=>({reviewer:r.reviewer,filled:r.filled,expected:r.expected,complete:r.complete,flags:Object.entries(r.records).filter(([,v])=>v.status!=="didukung").map(([hash,entry])=>({hash,...entry}))})),
    jointReviews:joint,agreement:joint?agree/joint:null};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),index=args.indexOf("--run");if(index<0||!args[index+1])throw Error("Gunakan --run <run.json>; opsional --reviewer <CSV> dua kali");
  const runFile=path.resolve(args[index+1]),directory=path.dirname(runFile);let run=JSON.parse(await fs.readFile(runFile,"utf8"));
  if(args.includes("--candidates")){
    const wires=Object.fromEntries(await Promise.all(run.cases.filter(c=>c.status==="ready"&&!c.auditCandidates).map(async c=>[c.id,JSON.parse(await fs.readFile(path.join(directory,c.id+".wire.json"),"utf8"))])));
    run=candidateRun(run,wires);
  }
  const prefix=run.candidateOnly?"kandidat":"saran";
  for(const alias of ["penilai-1","penilai-2"]){try{await fs.writeFile(path.join(directory,prefix+"-"+alias+".csv"),suggestionTemplate(run),{flag:"wx"})}catch(error){if(error.code!=="EEXIST")throw error}}
  const files=args.flatMap((name,i)=>name==="--reviewer"?[args[i+1]]:[]);
  if(files.some(f=>!f)||new Set(files.map(f=>path.resolve(f))).size!==files.length)throw Error("Berkas penilai kosong atau ganda");
  const reviews=await Promise.all(files.map(async(file,i)=>parseSuggestionReview(await fs.readFile(file,"utf8"),run,"penilai-"+(i+1))));
  const report=compareSuggestionReviews(run,reviews);await fs.writeFile(path.join(directory,prefix+"-comparison.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,directory},null,2));
}
