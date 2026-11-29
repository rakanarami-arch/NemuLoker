import {createHash} from "node:crypto";
import {cases,jobs} from "./cases.mjs";
import {RUBRIC,scoreCv} from "../lib/cv-rubric.ts";

export {RUBRIC};
export const datasetHash=createHash("sha256").update(JSON.stringify({cases,jobs})).digest("hex");
export const datasetId="nemu-cv-v1-"+datasetHash.slice(0,12);
export const columns=["dataset_id","case_id","criterion_id","criterion","weight","status","grade","reason","quote","next"];
const key=(id,criterion)=>id+"/"+criterion;

export function csv(rows){
  const escape=value=>{
    let text=String(value??"");
    if(typeof value==="string"&&/^[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  return "\uFEFF"+rows.map(row=>row.map(escape).join(";")).join("\r\n")+"\r\n";
}
export function parseCsv(input){
  if(Buffer.byteLength(input)>5*1024*1024)throw Error("CSV melebihi batas 5 MB");
  const text=input.replace(/^\uFEFF/,""),delimiter=text.split(/\r?\n/,1)[0].includes(";")?";":",";
  const rows=[];let row=[],field="",quoted=false,closed=false;
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(quoted){if(char==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=char;continue}
    if(closed&&char!==delimiter&&char!=="\r"&&char!=="\n")throw Error("Karakter setelah penutup kutip CSV tidak valid");
    if(char==='"'){if(field||closed)throw Error("Kutip CSV tidak valid");quoted=true}
    else if(char===delimiter){row.push(field);field="";closed=false}
    else if(char==="\r"||char==="\n"){if(char==="\r"&&text[i+1]==="\n")i++;row.push(field);if(row.some(Boolean))rows.push(row);row=[];field="";closed=false}
    else field+=char;
  }
  if(quoted)throw Error("Kutip CSV belum ditutup");
  row.push(field);if(row.some(Boolean))rows.push(row);
  return rows;
}
export function templateRows(){return [columns,...cases.flatMap(item=>RUBRIC.map(([name,weight],i)=>[datasetId,item.id,i+1,name,weight,"","","","",""]))]}

export function parseReview(text,reviewer){
  const [header,...rows]=parseCsv(text);
  if(!header||columns.some(c=>!header.includes(c))||new Set(header).size!==header.length)throw Error("Kolom CSV penilai tidak lengkap atau ganda");
  const records={},seen=new Set();
  for(const row of rows){
    if(row.length!==header.length)throw Error("Jumlah kolom baris CSV tidak sesuai");
    const cell=Object.fromEntries(header.map((name,i)=>[name,row[i]]));
    if(cell.dataset_id!==datasetId)throw Error("Versi dataset penilai tidak cocok");
    const example=cases.find(c=>c.id===cell.case_id);
    if(!example||!/^([1-9]|1[0-5])$/.test(cell.criterion_id))throw Error("ID kasus atau kriteria tidak dikenal");
    const id=Number(cell.criterion_id),recordKey=key(example.id,id);
    if(seen.has(recordKey))throw Error("Baris penilaian ganda: "+recordKey);seen.add(recordKey);
    if(cell.criterion!==RUBRIC[id-1][0]||Number(cell.weight)!==RUBRIC[id-1][1])throw Error("Nama atau bobot rubrik diubah");
    const status=cell.status.trim(),grade=cell.grade.trim();
    if(!status&&!grade)continue;
    if(!["dinilai","tidak_berlaku","belum_dapat_dinilai"].includes(status))throw Error("Status penilaian tidak dikenal: "+recordKey);
    if(status==="dinilai"?!/^[0-4]$/.test(grade):grade!=="")throw Error("Nilai harus 0-4 untuk dinilai, atau kosong untuk status lainnya: "+recordKey);
    if(status==="tidak_berlaku"&&(id!==12||jobs[example.job].portfolioRequired))throw Error("Kriteria wajib tidak boleh ditandai tidak berlaku: "+recordKey);
    if(!cell.reason.trim())throw Error("Alasan penilaian masih kosong: "+recordKey);
    const quote=cell.quote.trim();
    if(quote&&!example.blocks.some(block=>block.includes(quote)))throw Error("Kutipan penilai tidak cocok dengan CV rekaan: "+recordKey);
    if(status==="dinilai"&&Number(grade)>0&&id!==13&&!quote)throw Error("Nilai positif perlu kutipan dari CV rekaan: "+recordKey);
    records[recordKey]={caseId:example.id,id,status,grade:status==="dinilai"?Number(grade):null,reason:cell.reason.trim(),quote,next:cell.next.trim()};
  }
  const expected=cases.length*RUBRIC.length;
  return {reviewer,records,filled:Object.keys(records).length,expected,complete:Object.keys(records).length===expected};
}

const rounded=n=>Number(n.toFixed(4));
function metrics(pairs){
  if(!pairs.length)return {count:0,mae:null,weightedMae:null,exactAgreement:null};
  return {count:pairs.length,mae:rounded(pairs.reduce((n,p)=>n+Math.abs(p.a-p.b),0)/pairs.length),weightedMae:rounded(pairs.reduce((n,p)=>n+Math.abs(p.a-p.b)*p.weight,0)/pairs.reduce((n,p)=>n+p.weight,0)),exactAgreement:rounded(pairs.filter(p=>p.a===p.b).length/pairs.length)};
}
function humanScore(review,id){
  const entries=RUBRIC.map((_,i)=>review.records[key(id,i+1)]);if(entries.some(r=>!r))return null;
  const example=cases.find(c=>c.id===id);
  return scoreCv(entries.map(r=>({id:r.id,grade:r.grade})),jobs[example.job].portfolioRequired,true);
}
function modelStatus(example,criterion){return criterion.grade!==null?"dinilai":criterion.id===12&&!jobs[example.job].portfolioRequired?"tidak_berlaku":"belum_dapat_dinilai"}

export function compare(run,reviews){
  if(run.datasetHash!==datasetHash||run.datasetId!==datasetId)throw Error("Versi dataset hasil AI tidak cocok");
  if(reviews.length>2||new Set(reviews.map(r=>r.reviewer)).size!==reviews.length)throw Error("Gunakan paling banyak dua penilai dengan alias berbeda");
  if(new Set(run.cases.map(c=>c.id)).size!==run.cases.length||run.cases.some(c=>!cases.some(example=>example.id===c.id)))throw Error("Kasus model tidak dikenal atau ganda");
  if(run.cases.some(c=>c.status==="ready"&&(c.assessment.criteria.length!==15||new Set(c.assessment.criteria.map(r=>r.id)).size!==15||c.assessment.criteria.some(r=>!Number.isInteger(r.id)||r.id<1||r.id>15||(r.grade!==null&&(!Number.isInteger(r.grade)||r.grade<0||r.grade>4))))))throw Error("Hasil model tidak memuat 15 kriteria unik bernilai sah");
  if(new Set(run.cases.filter(c=>c.status==="ready").map(c=>c.assessment.rubric)).size>1)throw Error("Versi rubrik dalam satu audit berbeda");
  const ready=run.cases.filter(c=>c.status==="ready"),pairs=[],typeDifferences=[],details=[];
  for(const model of ready){
    const example=cases.find(c=>c.id===model.id);if(!example)throw Error("Kasus AI tidak dikenal");
    const calculated=scoreCv(model.assessment.criteria,jobs[example.job].portfolioRequired,true);
    if(["score","covered","applicable"].some(field=>model.assessment[field]!==calculated[field]))throw Error("Skor atau cakupan hasil AI tidak cocok dengan rincian kriteria");
    for(const review of reviews){
      for(const criterion of model.assessment.criteria){
        const human=review.records[key(model.id,criterion.id)];if(!human)continue;
        if(human.grade!==null&&criterion.grade!==null)pairs.push({id:criterion.id,a:criterion.grade,b:human.grade,weight:RUBRIC[criterion.id-1][1]});
        const state=modelStatus(example,criterion);
        if(human.status!==state)typeDifferences.push({caseId:model.id,id:criterion.id,reviewer:review.reviewer,model:state,human:human.status});
      }
      const human=humanScore(review,model.id);
      const sameCoverage=!!human&&human.covered===model.assessment.covered&&human.applicable===model.assessment.applicable;
      details.push({caseId:model.id,reviewer:review.reviewer,model:{score:model.assessment.score,covered:model.assessment.covered,applicable:model.assessment.applicable},human,sameCoverage,scoreDifference:sameCoverage&&human.score!==null&&model.assessment.score!==null?model.assessment.score-human.score:null});
    }
  }
  const interPairs=[],interTypes=[];
  if(reviews.length===2)for(const example of cases)for(let id=1;id<=15;id++){
    const a=reviews[0].records[key(example.id,id)],b=reviews[1].records[key(example.id,id)];if(!a||!b)continue;
    if(a.grade!==null&&b.grade!==null)interPairs.push({id,a:a.grade,b:b.grade,weight:RUBRIC[id-1][1]});
    if(a.status!==b.status)interTypes.push({caseId:example.id,id,a:a.status,b:b.status});
  }
  const complete=reviews.length===2&&reviews.every(r=>r.complete)&&ready.length===cases.length;
  return {datasetId,status:complete?"comparison_ready":"awaiting_human_or_model",accuracyApproved:false,
    explanation:"Data lengkap memungkinkan perbandingan; persetujuan akurasi memerlukan tinjauan manusia. Nilai harapan pengembang bukan label manusia.",
    model:{name:run.model,digest:run.modelDigest,readyCases:ready.length,expectedCases:cases.length},
    reviewers:reviews.map(({reviewer,filled,expected,complete})=>({reviewer,filled,expected,complete})),
    jointNumericMetrics:metrics(pairs),statusDifferences:typeDifferences,
    perCriterion:RUBRIC.map(([name],i)=>({id:i+1,name,...metrics(pairs.filter(p=>p.id===i+1))})),
    interRater:{...metrics(interPairs),statusDifferences:interTypes},perCase:details};
}
