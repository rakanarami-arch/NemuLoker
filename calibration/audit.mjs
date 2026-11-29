import fs from "node:fs/promises";
import path from "node:path";
import {pathToFileURL,fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {cases,jobs} from "./cases.mjs";
import {datasetHash} from "./core.mjs";
const args=process.argv.slice(2),value=name=>{const i=args.indexOf(name);return i<0?undefined:args[i+1]};
if(!value("--run"))throw Error("Gunakan --run <run.json> dan opsional --source <root-proyek>");
const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const source=path.resolve(value("--source")||project),runFile=path.resolve(value("--run"));
const run=JSON.parse(await fs.readFile(runFile,"utf8"));if(run.datasetHash!==datasetHash)throw Error("Dataset berbeda");
const {selectSuggestions,groundedRewrite}=await import(pathToFileURL(path.join(source,"lib/cv-suggestions.ts")));
const checks=[],replay=[];const add=(name,passed,details)=>checks.push({name,passed,details});
for(const record of run.cases){
  if(record.status!=="ready"){add(record.id+": model selesai",false,record.error);continue}
  const example=cases.find(c=>c.id===record.id),assessment=record.assessment;
  add(record.id+": 15 kriteria",assessment.criteria.length===15);
  add(record.id+": kontak dibaca lokal",assessment.criteria.find(c=>c.id===2)?.grade===4);
  add(record.id+": tidak menebak tata letak",assessment.criteria.find(c=>c.id===13)?.grade===null);
  if(!jobs[example.job].portfolioRequired)add(record.id+": portofolio opsional",assessment.criteria.find(c=>c.id===12)?.grade===null);
  if(record.id==="K06")add("K06: portofolio wajib yang absen",assessment.criteria.find(c=>c.id===12)?.grade===0);
  add(record.id+": byte sumber utuh",record.sourceUnchanged===true);
  const guarded=selectSuggestions(example.blocks,assessment.suggestions);
  replay.push({caseId:record.id,originalSuggestions:assessment.suggestions.length,rejected:guarded.rejected,retained:guarded.suggestions.length,notices:guarded.notices});
  add(record.id+": saran melewati pembatas konservatif",assessment.suggestions.every(s=>s.original===example.blocks[s.block]&&groundedRewrite(s.original,s.proposal)));
}
const score=id=>run.cases.find(c=>c.id===id&&c.status==="ready")?.assessment.score;
if(score("K02")!=null&&score("K01")!=null)add("Contoh relevan di atas contoh minim",score("K02")>score("K01"));
if(score("K02")!=null&&score("K03")!=null)add("Contoh relevan di atas contoh bidang lain",score("K02")>score("K03"));
const snapshot=[];
for(const [file,expected] of Object.entries(run.sourceHashes)){
  let actual;try{actual=createHash("sha256").update(await fs.readFile(path.join(source,file))).digest("hex")}catch(error){if(error.code!=="ENOENT")throw error}
  snapshot.push({file,matches:actual===expected});
}
const report={humanCalibration:"pending",accuracyApproved:false,description:"Pemeriksaan regresi berbasis fixture, bukan pengganti label manusia atau bukti kebenaran semantik.",
  model:run.model,rubrics:[...new Set(run.cases.filter(c=>c.status==="ready").map(c=>c.assessment.rubric))],
  readyCases:run.cases.filter(c=>c.status==="ready").length,expectedCases:cases.length,checks,guardReplay:replay,sourceHashes:snapshot,
  allEngineeringChecksPassed:checks.every(c=>c.passed),currentSourceMatchesRun:snapshot.every(c=>c.matches)};
const output=path.join(path.dirname(runFile),"audit.json");await fs.writeFile(output,JSON.stringify(report,null,2));
console.log(JSON.stringify({readyCases:report.readyCases,expectedCases:report.expectedCases,allEngineeringChecksPassed:report.allEngineeringChecksPassed,currentSourceMatchesRun:report.currentSourceMatchesRun,guardReplay:replay,accuracyApproved:false,report:output},null,2));
