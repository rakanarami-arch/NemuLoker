import {test,after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {prisma,db,transaction,disconnect} from "../runtime/database.mjs";
import {ensureAccountOwner,importGuest,activateProfile,purgeProfile} from "../runtime/applicant-data.mjs";
import {readLibrary,changeLibrary,LibraryError} from "../runtime/library.mjs";
import {cleanupExpired} from "../runtime/cleanup.mjs";
after(disconnect);
async function fixture(fn){
  const userId=randomUUID(),other=randomUUID(),guest=randomUUID();
  try{
    for(const id of [userId,other])await prisma.user.create({data:{id,email:id+"@example.test",name:"Pelamar rekaan",role:"applicant",emailVerified:true,createdAt:new Date(),updatedAt:new Date()}});
    await db.run("INSERT INTO search_sessions (id,expiresAt) VALUES (?,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 1 HOUR))",[guest]);
    const a=await transaction(s=>ensureAccountOwner(s,userId)),b=await transaction(s=>ensureAccountOwner(s,other));await fn({a,b,userId,other,guest});
  }finally{await db.run("DELETE FROM search_sessions WHERE id=?",[guest]);await prisma.user.deleteMany({where:{id:{in:[userId,other]}}})}
}
async function mutate(id,change){const current=await readLibrary(db,id);return transaction(s=>changeLibrary(s,id,{...change,scope:current.scope,revision:current.revision}))}
async function move(f,extra={}){const source=await readLibrary(db,f.guest),target=await readLibrary(db,f.a);return transaction(s=>importGuest(s,f.userId,f.guest,{scope:target.scope,revision:target.revision,guestScope:source.scope,guestRevision:source.revision,...extra}))}

test("pemilik akun stabil dan simpanan terpisah dari guest serta akun lain",async()=>fixture(async f=>{
  assert.equal(await transaction(s=>ensureAccountOwner(s,f.userId)),f.a);await mutate(f.a,{action:"save",id:"demo-01",saved:true});
  assert.equal((await readLibrary(db,f.a)).expiresAt,null);assert.equal((await readLibrary(db,f.a)).account,true);assert.deepEqual((await readLibrary(db,f.b)).saved,[]);assert.deepEqual((await readLibrary(db,f.guest)).saved,[]);
}));
test("pemindahan guest menggabungkan catatan, menjaga data akun dan menghapus hanya sumber yang diakui",async()=>fixture(async f=>{
  await mutate(f.a,{action:"record",id:"demo-01"});await mutate(f.a,{action:"status",id:"demo-01",status:"Wawancara"});await mutate(f.guest,{action:"record",id:"demo-01"});await mutate(f.guest,{action:"save",id:"demo-02",saved:true});
  const result=await move(f);assert.equal(result.saved,1);assert.equal(result.journey,1);assert.equal((await readLibrary(db,f.a)).journey[0].status,"Wawancara");assert.deepEqual((await readLibrary(db,f.guest)).saved,[]);assert.deepEqual((await readLibrary(db,f.guest)).journey,[]);
}));
test("konflik revisi membatalkan pemindahan guest",async()=>fixture(async f=>{
  await mutate(f.guest,{action:"save",id:"demo-01",saved:true});await assert.rejects(move(f,{guestRevision:99}),LibraryError);assert.equal((await readLibrary(db,f.guest)).saved.length,1);assert.deepEqual((await readLibrary(db,f.a)).saved,[]);
}));
test("profil dan CV dipindahkan hanya atas pilihan eksplisit dan masa berlakunya tidak diperpanjang",async()=>fixture(async f=>{
  const cv=randomUUID(),bytes=Buffer.from("fixture CV privat"),review=randomUUID();
  await db.run("INSERT INTO applicant_profiles (sessionId,first,age,education) VALUES (?,'Rekaan',17,'siswa')",[f.guest]);
  await db.run("INSERT INTO profile_cvs VALUES (?,?,?,'uji.docx','test/data',?,?)",[cv,f.guest,"v1",bytes.length,bytes]);
  await db.run("INSERT INTO cv_reviews VALUES (?,?,?,'v1',1,?,'{}',UTC_TIMESTAMP(3))",[review,cv,"demo-01",randomUUID()]);
  await move(f);assert.equal((await db.rows("SELECT sessionId FROM profile_cvs WHERE id=?",[cv]))[0].sessionId,f.guest);
  assert.equal((await move(f,{includeProfile:true})).profileMoved,true);
  const [saved]=await db.rows("SELECT sessionId,bytes FROM profile_cvs WHERE id=?",[cv]);assert.equal(saved.sessionId,f.a);assert.ok(Buffer.from(saved.bytes).equals(bytes));
  const [times]=await db.rows("SELECT profileExpiresAt,(SELECT expiresAt FROM search_sessions WHERE id=?) AS guestExpiry FROM search_sessions WHERE id=?",[f.guest,f.a]);assert.equal(+new Date(times.profileExpiresAt),+new Date(times.guestExpiry));
  assert.equal((await db.rows("SELECT id FROM cv_reviews WHERE id=?",[review])).length,1);
}));
test("profil/CV akun yang sudah ada tidak ditimpa saat pemindahan",async()=>fixture(async f=>{
  await transaction(s=>activateProfile(s,f.a));await db.run("INSERT INTO applicant_profiles (sessionId,first) VALUES (?,'Akun')",[f.a]);await db.run("INSERT INTO applicant_profiles (sessionId,first) VALUES (?,'Guest')",[f.guest]);
  assert.equal((await move(f,{includeProfile:true})).profileMoved,false);assert.equal((await db.rows("SELECT first FROM applicant_profiles WHERE sessionId=?",[f.a]))[0].first,"Akun");assert.equal((await db.rows("SELECT first FROM applicant_profiles WHERE sessionId=?",[f.guest]))[0].first,"Guest");
}));
test("profil sementara kedaluwarsa menghapus CV/ulasan tanpa menghapus akun dan simpanan",async()=>fixture(async f=>{
  await mutate(f.a,{action:"save",id:"demo-01",saved:true});await transaction(s=>activateProfile(s,f.a));
  await db.run("INSERT INTO applicant_profiles (sessionId,first) VALUES (?,'Rekaan')",[f.a]);await db.run("INSERT INTO profile_cvs VALUES (?,?,?,'uji.docx','test/data',1,?)",[randomUUID(),f.a,"v1",Buffer.from("x")]);
  await db.run("UPDATE search_sessions SET profileExpiresAt=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 MINUTE) WHERE id=?",[f.a]);await transaction(s=>purgeProfile(s,f.a));
  assert.equal((await db.rows("SELECT * FROM profile_cvs WHERE sessionId=?",[f.a])).length,0);assert.equal((await db.rows("SELECT * FROM applicant_profiles WHERE sessionId=?",[f.a])).length,0);assert.equal((await readLibrary(db,f.a)).saved.length,1);
}));
test("hapus akun menghapus seluruh data kanonis melalui cascade",async()=>fixture(async f=>{
  await mutate(f.a,{action:"save",id:"demo-01",saved:true});await mutate(f.a,{action:"record",id:"demo-02"});await prisma.user.delete({where:{id:f.userId}});
  for(const table of ["search_sessions","saved_jobs","application_journal","applicant_libraries"])assert.equal((await db.rows("SELECT * FROM "+table+" WHERE "+(table==="search_sessions"?"id":"sessionId")+"=?",[f.a])).length,0);
}));

test("pembersihan akun belum terverifikasi mempertahankan akun terverifikasi dan kurator",async()=>fixture(async f=>{
  const pending=randomUUID(),curator=randomUUID();
  try{
    for(const [id,role,verified] of [[pending,"applicant",false],[curator,"curator",false]])await prisma.user.create({data:{id,email:id+"@example.test",name:"Uji retensi",role,emailVerified:verified,createdAt:new Date(Date.now()-8*86400000),updatedAt:new Date()}});
    await mutate(f.a,{action:"save",id:"demo-01",saved:true});await transaction(s=>cleanupExpired(s));
    assert.equal(await prisma.user.count({where:{id:pending}}),0);assert.equal(await prisma.user.count({where:{id:curator}}),1);assert.equal(await prisma.user.count({where:{id:f.userId}}),1);assert.equal((await readLibrary(db,f.a)).saved.length,1);
  }finally{await prisma.user.deleteMany({where:{id:{in:[pending,curator]}}})}
}));
