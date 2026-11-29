import {test,after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {db,transaction,disconnect} from "../runtime/database.mjs";
import {readLibrary,changeLibrary,LibraryError} from "../runtime/library.mjs";
after(disconnect);
async function owners(fn){const ids=[randomUUID(),randomUUID()];try{for(const id of ids)await db.run("INSERT INTO search_sessions (id,expiresAt) VALUES (?,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 1 HOUR))",[id]);await fn(...ids)}finally{for(const id of ids)await db.run("DELETE FROM search_sessions WHERE id=?",[id])}}
async function change(id,payload,state){state??=await readLibrary(db,id);return transaction(s=>changeLibrary(s,id,{...payload,scope:state.scope,revision:state.revision}))}

test("simpanan, catatan, status manual dan penghapusan tersimpan di MariaDB",async()=>owners(async id=>{
  await change(id,{action:"save",id:"demo-01",saved:true});await change(id,{action:"record",id:"demo-01"});
  const original=await readLibrary(db,id);assert.equal(original.saved.length,1);assert.equal(original.journey[0].status,"Disiapkan");
  await change(id,{action:"save",id:"demo-01",saved:true});assert.equal((await readLibrary(db,id)).revision,original.revision);
  await change(id,{action:"status",id:"demo-01",status:"Wawancara"});assert.equal((await readLibrary(db,id)).journey[0].date,original.journey[0].date);
  assert.equal((await readLibrary(db,id)).journey[0].status,"Wawancara");
  await change(id,{action:"save",id:"demo-01",saved:false});await change(id,{action:"remove",id:"demo-01"});
  const result=await readLibrary(db,id);assert.deepEqual(result.saved,[]);assert.deepEqual(result.journey,[]);
}));
test("dua pemilik terisolasi dan scope pemilik lain ditolak",async()=>owners(async(a,b)=>{
  await change(a,{action:"save",id:"demo-01",saved:true});await change(a,{action:"record",id:"demo-01"});
  assert.deepEqual((await readLibrary(db,b)).saved,[]);assert.deepEqual((await readLibrary(db,b)).journey,[]);
  await assert.rejects(change(b,{action:"status",id:"demo-01",status:"Dikirim"}),error=>error instanceof LibraryError&&error.status===404);
  await assert.rejects(change(b,{action:"save",id:"demo-01",saved:false},await readLibrary(db,a)),error=>error instanceof LibraryError&&error.status===409);
  assert.equal((await readLibrary(db,a)).saved.length,1);
}));
test("dua tab dengan revisi sama tidak saling menimpa",async()=>owners(async id=>{
  const original=await readLibrary(db,id),results=await Promise.allSettled([change(id,{action:"record",id:"demo-01"},original),change(id,{action:"save",id:"demo-02",saved:true},original)]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);assert.ok(results.some(r=>r.status==="rejected"&&r.reason instanceof LibraryError));
  const latest=await readLibrary(db,id);assert.equal(latest.revision,1);assert.equal(latest.saved.length+latest.journey.length,1);
}));
test("kegagalan pencatatan revisi membatalkan seluruh impor",async()=>owners(async id=>{
  const original=await readLibrary(db,id),date="2026-01-01T00:00:00.000Z";
  await assert.rejects(transaction(s=>changeLibrary({...s,run:async(sql,params)=>{if(sql.startsWith("INSERT INTO applicant_libraries"))throw Error("fixture revision failure");return s.run(sql,params)}},id,{scope:original.scope,revision:0,action:"import",saved:[{id:"demo-01",date}],journey:[{id:"demo-02",date,status:"Dikirim"}]})),/fixture revision failure/);
  assert.deepEqual(await readLibrary(db,id),original);
}));
test("impor menggabungkan ID, mempertahankan catatan server dan mengakui hanya lowongan tersedia",async()=>owners(async id=>{
  await change(id,{action:"record",id:"demo-01"});await change(id,{action:"status",id:"demo-01",status:"Wawancara"});
  const before=await readLibrary(db,id),date="2026-01-01T00:00:00.000Z";
  const result=await change(id,{action:"import",saved:[{id:"demo-02",date},{id:"demo-02",date},{id:"tidak-ada",date}],journey:[{id:"demo-01",date,status:"Disiapkan"},{id:"demo-02",date,status:"Dikirim"}]});
  assert.deepEqual(result.acceptedSaved,["demo-02"]);assert.deepEqual(result.acceptedJourney,["demo-01","demo-02"]);assert.equal(result.skipped,1);
  assert.equal(result.state.journey.find(row=>row.id==="demo-01").status,"Wawancara");assert.equal(result.state.journey.find(row=>row.id==="demo-01").date,before.journey[0].date);
  assert.equal(result.state.journey.find(row=>row.id==="demo-02").date,date);
}));
test("sesi kedaluwarsa menolak akses dan hapus sesi menghapus ketiga tabel",async()=>owners(async id=>{
  await change(id,{action:"save",id:"demo-01",saved:true});await change(id,{action:"record",id:"demo-01"});
  const previous=await readLibrary(db,id);await db.run("UPDATE search_sessions SET expiresAt=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 MINUTE) WHERE id=?",[id]);
  await assert.rejects(readLibrary(db,id),error=>error instanceof LibraryError&&error.status===401);await assert.rejects(change(id,{action:"remove",id:"demo-01"},previous),error=>error instanceof LibraryError&&error.status===401);
  await db.run("DELETE FROM search_sessions WHERE id=?",[id]);for(const table of ["saved_jobs","application_journal","applicant_libraries"])assert.equal((await db.rows("SELECT * FROM "+table+" WHERE sessionId=?",[id])).length,0);
}));
test("batas 200 simpanan membatalkan impor berlebih tanpa kehilangan data",async()=>owners(async id=>{
  const employer=randomUUID(),jobs=Array.from({length:201},()=>randomUUID());
  try{
    await transaction(async s=>{await s.run("INSERT INTO employers VALUES (?, ?,1,UTC_TIMESTAMP(3),'rekaan')",[employer,"Perusahaan uji batas"]);for(const [index,job] of jobs.entries()){await s.run("INSERT INTO jobs VALUES (?,?,?,'published',1,UTC_TIMESTAMP(3),NULL,'{}')",[job,employer,"Posisi uji "+index]);if(index<199)await s.run("INSERT INTO saved_jobs VALUES (?,?,UTC_TIMESTAMP(3))",[id,job])}});
    const date="2026-01-01T00:00:00.000Z",before=await readLibrary(db,id);
    await assert.rejects(change(id,{action:"import",saved:jobs.slice(199).map(job=>({id:job,date})),journey:[]}),LibraryError);assert.deepEqual(await readLibrary(db,id),before);
    await db.run("DELETE FROM jobs WHERE id=?",[jobs[0]]);assert.equal((await readLibrary(db,id)).saved.length,198);
  }finally{await db.run("DELETE FROM employers WHERE id=?",[employer])}
}));
