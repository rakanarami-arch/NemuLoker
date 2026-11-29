import test from "node:test";
import assert from "node:assert/strict";
import {cases,jobs} from "./cases.mjs";
import {scoreCv,modelInput} from "../lib/cv-rubric.ts";
import {RUBRIC,datasetId,datasetHash,csv,parseCsv,templateRows,parseReview,compare} from "./core.mjs";

// Artificial numbers below test the comparator only. They are never exported
// as human labels or used to claim real calibration accuracy.
function model(){return {datasetId,datasetHash,model:"test",modelDigest:"test-digest",cases:cases.map(c=>{const criteria=RUBRIC.map((_,i)=>({id:i+1,grade:i===11||i===12?null:3}));return {id:c.id,status:"ready",assessment:{...scoreCv(criteria,jobs[c.job].portfolioRequired,true),rubric:"unit-only",criteria}}})}}
function filled(){return templateRows().map((row,index)=>{
  if(!index)return row;const out=[...row],id=Number(out[2]);out[5]=id===13?"belum_dapat_dinilai":id===12&&cases.find(c=>c.id===out[1]).job==="admin"?"tidak_berlaku":"dinilai";
  out[6]=out[5]==="dinilai"?"3":"";out[7]="Alasan sintetis untuk tes parser.";out[8]=out[5]==="dinilai"?cases.find(c=>c.id===out[1]).blocks[0]:"";return out;
})}
test("CSV mendukung BOM, titik koma, kutip ganda dan alasan multiline",()=>{
  const rows=[["a","b"],["kutip \"dan\"; teks","baris satu\nbaris dua"]];assert.deepEqual(parseCsv(csv(rows)),rows);
  assert.deepEqual(parseCsv('a,b\n"x,y",z\n'),[["a","b"],["x,y","z"]]);assert.throws(()=>parseCsv('a;b\n"belum tutup'));
});
test("template kosong tetap pending dan tidak menghasilkan angka akurasi",()=>{
  const review=parseReview(csv(templateRows()),"a");assert.equal(review.filled,0);assert.equal(review.complete,false);
  const result=compare(model(),[review]);assert.equal(result.status,"awaiting_human_or_model");assert.equal(result.jointNumericMetrics.mae,null);assert.equal(result.accuracyApproved,false);
});
test("CSV menolak nilai palsu, kutipan palsu, dataset salah dan baris ganda",()=>{
  for(const [column,value] of [[0,"wrong-dataset"],[6,"5"],[7,""],[8,"Kutipan ini tidak ada"]]){const rows=filled();rows[1][column]=value;assert.throws(()=>parseReview(csv(rows),"a"))}
  const duplicate=filled();duplicate.push(duplicate[1]);assert.throws(()=>parseReview(csv(duplicate),"a"));
  const missing=filled();missing[0]=missing[0].filter(c=>c!=="status");assert.throws(()=>parseReview(csv(missing),"a"));
});
test("status null tidak disamakan dengan nilai nol; MAE hanya pasangan numerik",()=>{
  const rows=templateRows();rows[1][5]="dinilai";rows[1][6]="0";rows[1][7]="Unsur tidak ditemukan.";
  rows[2][5]="belum_dapat_dinilai";rows[2][7]="Bukti teknis kurang.";
  const review=parseReview(csv(rows),"a"),result=compare(model(),[review]);
  assert.equal(result.jointNumericMetrics.count,1);assert.equal(result.jointNumericMetrics.mae,3);assert.equal(result.statusDifferences.length,1);
});
test("dua penilai lengkap memungkinkan perbandingan, tanpa mengesahkan akurasi",()=>{
  const a=parseReview(csv(filled()),"a"),b=parseReview(csv(filled()),"b"),result=compare(model(),[a,b]);
  assert.equal(result.status,"comparison_ready");assert.equal(result.accuracyApproved,false);assert.equal(result.interRater.mae,0);assert.ok(result.perCase.every(c=>c.human));
  assert.throws(()=>compare({...model(),datasetHash:"wrong"},[a,b]));assert.throws(()=>compare(model(),[a,a]));
});
test("review parsial dan kegagalan satu model tidak dinyatakan lengkap",()=>{
  const rows=filled().slice(0,16),a=parseReview(csv(rows),"a");assert.equal(a.filled,15);assert.equal(a.complete,false);
  const run=model();run.cases[0]={id:"K01",status:"failed"};assert.equal(compare(run,[a]).status,"awaiting_human_or_model");
  const invalid=model();invalid.cases[0].assessment.criteria[0].grade=5;assert.throws(()=>compare(invalid,[]));
  const wrongScore=model();wrongScore.cases[0].assessment.score=100;assert.throws(()=>compare(wrongScore,[]));
});
test("variasi usia dan gender disamarkan menjadi masukan penilaian yang sama",()=>{
  const base=cases.find(c=>c.id==="K02");
  const a=modelInput([...base.blocks,"Usia 17","Perempuan"],base.identifiers),b=modelInput([...base.blocks,"Usia 42","Laki-laki"],base.identifiers);
  assert.deepEqual(a,b);
});
test("skor dengan cakupan berbeda tidak disajikan sebagai selisih sebanding",()=>{
  const rows=filled(),row=rows.find((r,i)=>i>0&&r[1]==="K01"&&Number(r[2])===5);
  row[5]="belum_dapat_dinilai";row[6]="";row[7]="Bukti teknis kurang.";
  const report=compare(model(),[parseReview(csv(rows),"a")]),detail=report.perCase.find(c=>c.caseId==="K01");
  assert.equal(detail.sameCoverage,false);assert.equal(detail.scoreDifference,null);
});
