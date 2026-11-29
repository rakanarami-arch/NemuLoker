import test from "node:test";
import assert from "node:assert/strict";
import {datasetId,datasetHash,csv,parseCsv} from "./core.mjs";
import {candidateRun,suggestionTemplate,parseSuggestionReview,compareSuggestionReviews} from "./suggestion-review.mjs";
const run={datasetId,datasetHash,modelDigest:"test-only",cases:[{id:"K01",status:"ready",assessment:{rubric:"test-only",suggestions:[{block:2,original:"Saya ingin belajar.",proposal:"Saya telah berpengalaman."}]}}]};
test("lembar fakta kosong tidak mengesahkan saran AI",()=>{
  const review=parseSuggestionReview(suggestionTemplate(run),run,"a");assert.equal(review.filled,0);assert.equal(compareSuggestionReviews(run,[review]).accuracyApproved,false);
});
test("penilaian fakta terikat pada hash versi dan teks saran",()=>{
  const rows=parseCsv(suggestionTemplate(run));rows[1][5]="menambah_fakta";rows[1][6]="Minat diubah menjadi pengalaman.";
  const review=parseSuggestionReview(csv(rows),run,"a");assert.equal(review.complete,true);
  const result=compareSuggestionReviews(run,[review,{...review,reviewer:"b"}]);assert.equal(result.status,"comparison_ready");assert.equal(result.agreement,1);assert.equal(result.accuracyApproved,false);assert.equal(result.reviewers[0].flags.length,1);
  rows[1][4]="Teks diganti";assert.throws(()=>parseSuggestionReview(csv(rows),run,"a"));
});
test("kandidat mentah untuk audit dibedakan dari saran yang ditampilkan",()=>{
  const wires={K01:{request:{messages:[{content:""},{content:JSON.stringify({bolehDiperbaiki:["p2"]})}]},response:JSON.stringify({suggestions:[{block:"p2",proposal:"Contoh kandidat",reason:"Contoh"}]})}};
  const candidates=candidateRun(run,wires);assert.equal(candidates.candidateOnly,true);assert.equal(candidates.cases[0].assessment.suggestions[0].original,"Ringkasan: Saya ingin belajar administrasi.");
  const report=compareSuggestionReviews(candidates,[]);assert.equal(report.subject,"raw_candidates_not_for_export");assert.equal(report.accuracyApproved,false);
  assert.equal(run.candidateOnly,undefined);
});
