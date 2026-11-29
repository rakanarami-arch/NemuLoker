import {test,after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {db,transaction,disconnect} from "../runtime/database.mjs";
import {curate,Conflict} from "../runtime/curation.mjs";
import {employerState} from "../runtime/employer-state.mjs";
import {recordTerms,recordPlacement,recordEmployer} from "../runtime/catalog.mjs";
after(disconnect);
async function fixture(fn,statuses=["published","published","draft","held","closed"]){
  const ids=[randomUUID(),randomUUID()],jobs=[];
  try{
    await transaction(async s=>{
      for(const id of ids){await s.run("INSERT INTO employers VALUES (?,?,1,UTC_TIMESTAMP(3),?)",[id,"Pemberi kerja uji "+id.slice(0,8),"Identitas rekaan"]);await recordEmployer(s,id,"uji","Verifikasi rekaan")}
      for(const [index,status] of [...statuses,"published"].entries()){
        const id=randomUUID(),employerId=index===statuses.length?ids[1]:ids[0];jobs.push(id);
        const details={channel:true,light:true,students:true,diploma:false,min:15,max:null,amount:50000,unit:"sif",experience:null,field:"Administrasi",kind:"Paruh waktu",city:"Kota Bandung",address:"Area demo Alun-Alun Bandung",lat:-6.9175,lng:107.6093,confirmed:true,tasks:"Mencatat inventaris buku rekaan",shifts:[[{day:5,start:540,end:720}]],complete:true,portfolioRequired:false};
        await s.run("INSERT INTO jobs VALUES (?,?,?,?,1,UTC_TIMESTAMP(3),DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 14 DAY),?)",[id,employerId,"Posisi uji "+id.slice(0,8),status,JSON.stringify(details)]);
        await recordTerms(s,id,1,details,"uji","Syarat rekaan");await recordPlacement(s,id,details);
      }
    });
    await fn({id:ids[0],other:ids[1],jobs:jobs.slice(0,-1),otherJob:jobs.at(-1),statuses});
  }finally{for(const id of ids)await db.run("DELETE FROM employers WHERE id=?",[id])}
}
async function request(id){return {action:"revoke-employer",id,employerRevision:(await employerState(db,id)).revision,confirmRevocation:true,reason:"Identitas perlu diperiksa ulang"}}
const revoke=change=>transaction(s=>curate(s,"kurator-uji",change));
async function state(id){
  const parts=[];
  for(const [sql,params] of [
    ["SELECT * FROM employers WHERE id=?",[id]],
    ["SELECT * FROM jobs WHERE employerId=? ORDER BY id",[id]],
    ["SELECT * FROM employer_verifications WHERE employerId=? ORDER BY id",[id]],
    ["SELECT r.* FROM job_reviews r JOIN jobs j ON j.id=r.jobId WHERE j.employerId=? ORDER BY r.id",[id]],
    ["SELECT a.* FROM audit_events a JOIN jobs j ON j.id=a.jobId WHERE j.employerId=? ORDER BY a.id",[id]],
    ["SELECT o.* FROM job_shift_options o JOIN jobs j ON j.id=o.jobId WHERE j.employerId=? ORDER BY o.id",[id]],
  ])parts.push(await db.rows(sql,params));
  return createHash("sha256").update(JSON.stringify(parts,(_,v)=>typeof v==="bigint"?String(v):v)).digest("hex");
}
const publish=(id,version,extra={})=>({action:"review",id,version,status:"published",reason:"Identitas dan kanal diperiksa ulang",identity:true,channel:true,light:true,students:true,diploma:false,...extra});

test("pencabutan menahan semua lowongan terbit, membatalkan formulir lama, dan mencatat audit tanpa mengubah perusahaan lain",async()=>fixture(async f=>{
  const otherBefore=await state(f.other),change=await request(f.id);
  await revoke(change);
  const company=await employerState(db,f.id);assert.equal(company.verified,false);assert.equal(company.published,0);
  const positions=await db.rows("SELECT * FROM jobs WHERE employerId=?",[f.id]);
  for(const job of positions){
    const before=f.statuses[f.jobs.indexOf(job.id)];assert.equal(job.status,before==="published"?"held":before);assert.equal(job.version,2);
    const details=typeof job.details==="string"?JSON.parse(job.details):job.details;assert.equal(details.channel,false);assert.equal(details.light,false);assert.equal(details.students,null);assert.equal(details.shifts[0][0].start,540);
    const [review]=await db.rows("SELECT * FROM job_reviews WHERE jobId=? AND version=2",[job.id]);assert.equal(!!review.channel,false);assert.equal(!!review.light,false);assert.equal(review.students,null);
    const [audit]=await db.rows("SELECT * FROM audit_events WHERE jobId=?",[job.id]);assert.equal(audit.oldStatus,before);assert.equal(audit.newStatus,job.status);assert.equal(audit.reason,change.reason);
    assert.equal((await db.rows("SELECT * FROM job_worksites WHERE jobId=?",[job.id])).length,1);
  }
  const events=await db.rows("SELECT * FROM employer_verifications WHERE employerId=? AND verified=0",[f.id]);assert.equal(events.length,1);assert.equal(events[0].actor,"kurator-uji");assert.equal(events[0].evidence,change.reason);
  assert.equal(await state(f.other),otherBefore);
  for(const job of f.jobs)await assert.rejects(transaction(s=>curate(s,"lama",publish(job,1))),Conflict);
  await assert.rejects(transaction(s=>curate(s,"baru",publish(f.jobs[0],2,{identity:false}))),Conflict);
  await assert.rejects(transaction(s=>curate(s,"baru",publish(f.jobs[0],2,{channel:false}))),Conflict);
  await transaction(s=>curate(s,"baru",publish(f.jobs[0],2)));
  assert.equal((await employerState(db,f.id)).verified,true);
  const remaining=await db.rows("SELECT status FROM jobs WHERE employerId=? AND id<>?",[f.id,f.jobs[0]]);
  assert.equal(remaining.filter(job=>job.status==="published").length,0);
}));

test("kegagalan audit membatalkan perusahaan, penahanan, versi dan riwayat dalam satu transaksi",async()=>fixture(async f=>{
  const before=await state(f.id),change=await request(f.id);
  await assert.rejects(transaction(s=>curate({...s,run:async(sql,params)=>{if(sql.startsWith("INSERT INTO audit_events"))throw Error("fixture audit unavailable");return s.run(sql,params)}},"uji",change)),/fixture audit unavailable/);
  assert.equal(await state(f.id),before);
}));

test("dua pencabutan bersamaan hanya menghasilkan satu keputusan",async()=>fixture(async f=>{
  const change=await request(f.id),results=await Promise.allSettled([revoke(change),revoke(change)]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);assert.ok(results.some(r=>r.status==="rejected"&&r.reason instanceof Conflict),JSON.stringify(results.map(r=>r.status==="rejected"?{name:r.reason.name,code:r.reason.code,message:r.reason.message}:r.status)));
  assert.equal((await db.rows("SELECT id FROM employer_verifications WHERE employerId=? AND verified=0",[f.id])).length,1);
  assert.equal((await db.rows("SELECT a.id FROM audit_events a JOIN jobs j ON j.id=a.jobId WHERE j.employerId=?",[f.id])).length,f.jobs.length);
}));

test("formulir pencabutan lama ditolak ketika lowongan berubah",async()=>fixture(async f=>{
  const change=await request(f.id);await transaction(s=>curate(s,"lain",publish(f.jobs[0],1)));
  const before=await state(f.id);await assert.rejects(revoke(change),Conflict);assert.equal(await state(f.id),before);
}));

test("pencabutan dan penerbitan bersamaan terserialisasi, keputusan yang usang ditolak",async()=>fixture(async f=>{
  const change=await request(f.id);
  const results=await Promise.allSettled([revoke(change),transaction(s=>curate(s,"penerbit",publish(f.jobs[0],1)))]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);assert.ok(results.some(r=>r.status==="rejected"&&r.reason instanceof Conflict),JSON.stringify(results.map(r=>r.status==="rejected"?{name:r.reason.name,code:r.reason.code,message:r.reason.message}:r.status)));
  if((await employerState(db,f.id)).verified)await revoke(await request(f.id));
  assert.equal((await employerState(db,f.id)).published,0);assert.equal((await employerState(db,f.id)).verified,false);
}));

test("pemberi kerja tanpa lowongan tetap memiliki riwayat pencabutan",async()=>fixture(async f=>{
  await revoke(await request(f.id));assert.equal((await employerState(db,f.id)).verified,false);
  assert.equal((await db.rows("SELECT id FROM employer_verifications WHERE employerId=? AND verified=0",[f.id])).length,1);
  await assert.rejects(revoke(await request(f.id)),Conflict);
},[]));

test("konfirmasi dan alasan wajib, payload salah tidak mengubah data",async()=>fixture(async f=>{
  const change=await request(f.id),before=await state(f.id);
  for(const extra of [{confirmRevocation:false},{reason:" "},{reason:"x".repeat(192)},{employerRevision:"0".repeat(64)}])await assert.rejects(revoke({...change,...extra}),Conflict);
  assert.equal(await state(f.id),before);
}));
