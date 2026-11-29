import {createHash} from "node:crypto";
import {libraryLimit} from "../lib/library-data.ts";
export class LibraryError extends Error{constructor(message,status=409){super(message);this.status=status}}
const scopeOf=id=>createHash("sha256").update("nemu-library:"+id).digest("hex");
async function session(s,id,lock=false){
  const [row]=await s.rows("SELECT id,expiresAt,userId FROM search_sessions WHERE id=? AND (expiresAt>UTC_TIMESTAMP(3) OR (expiresAt IS NULL AND userId IS NOT NULL))"+(lock?" FOR UPDATE":""),[id]);
  if(!row)throw new LibraryError("Sesi sudah berakhir. Buka Profil saya untuk memulai sesi baru.",401);
  return row;
}
export async function readLibrary(s,id){
  const active=await session(s,id);
  const [version]=await s.rows("SELECT version FROM applicant_libraries WHERE sessionId=?",[id]);
  const saved=await s.rows("SELECT jobId,createdAt FROM saved_jobs WHERE sessionId=? ORDER BY createdAt DESC,jobId",[id]);
  const journey=await s.rows("SELECT jobId,createdAt,status FROM application_journal WHERE sessionId=? ORDER BY createdAt DESC,jobId",[id]);
  return {active:true,account:!!active.userId,scope:scopeOf(id),revision:Number(version?.version??0),expiresAt:active.expiresAt?new Date(active.expiresAt).toISOString():null,
    saved:saved.map(row=>({id:row.jobId,date:new Date(row.createdAt).toISOString()})),
    journey:journey.map(row=>({id:row.jobId,date:new Date(row.createdAt).toISOString(),status:row.status}))};
}
export async function changeLibrary(s,id,change){
  await session(s,id,true);
  const current=await readLibrary(s,id);
  if(change.scope!==current.scope)throw new LibraryError("Sesi pelamar berubah. Muat ulang sebelum menyimpan kembali.");
  if(change.revision!==current.revision)throw new LibraryError("Catatan berubah dari tab lain. Data terbaru sudah dimuat; periksa lalu ulangi tindakanmu.");
  let changed=false;
  const receipt={acceptedSaved:[],acceptedJourney:[],skipped:0};
  async function publicJob(jobId){return (await s.rows("SELECT id FROM jobs WHERE id=? AND status<>'draft'",[jobId])).length>0}
  const savedIds=new Set(current.saved.map(row=>row.id)),journeyIds=new Set(current.journey.map(row=>row.id));
  async function addSaved(jobId,date){
    if(savedIds.has(jobId))return;
    if(savedIds.size>=libraryLimit)throw new LibraryError("Maksimal 200 lowongan tersimpan. Hapus salah satu sebelum menambah.");
    await s.run("INSERT INTO saved_jobs VALUES (?,?,?)",[id,jobId,date??new Date()]);savedIds.add(jobId);changed=true;
  }
  async function addJourney(jobId,date,status="Disiapkan"){
    if(journeyIds.has(jobId))return;
    if(journeyIds.size>=libraryLimit)throw new LibraryError("Maksimal 200 catatan lamaran. Hapus salah satu sebelum menambah.");
    await s.run("INSERT INTO application_journal VALUES (?,?,?,?,UTC_TIMESTAMP(3))",[id,jobId,status,date??new Date()]);journeyIds.add(jobId);changed=true;
  }
  if(change.action==="import"){
    for(const [kind,items] of [["saved",change.saved],["journey",change.journey]]){
      const seen=new Set();
      for(const item of items){
        if(seen.has(item.id))continue;seen.add(item.id);
        if(!await publicJob(item.id)){receipt.skipped++;continue}
        if(kind==="saved"){await addSaved(item.id,new Date(item.date));receipt.acceptedSaved.push(item.id)}
        else{await addJourney(item.id,new Date(item.date),item.status);receipt.acceptedJourney.push(item.id)}
      }
    }
  }else if(change.action==="save"){
    if(change.saved){if(!await publicJob(change.id))throw new LibraryError("Lowongan tidak tersedia untuk disimpan.",404);await addSaved(change.id)}
    else{changed=!!await s.run("DELETE FROM saved_jobs WHERE sessionId=? AND jobId=?",[id,change.id])}
  }else if(change.action==="record"){
    if(!await publicJob(change.id))throw new LibraryError("Lowongan tidak tersedia untuk dicatat.",404);await addJourney(change.id);
  }else if(change.action==="remove"){
    changed=!!await s.run("DELETE FROM application_journal WHERE sessionId=? AND jobId=?",[id,change.id]);
  }else if(change.action==="status"){
    const entry=current.journey.find(row=>row.id===change.id);
    if(!entry)throw new LibraryError("Catatan tidak tersedia pada sesi ini.",404);
    if(entry.status!==change.status){await s.run("UPDATE application_journal SET status=?,updatedAt=UTC_TIMESTAMP(3) WHERE sessionId=? AND jobId=?",[change.status,id,change.id]);changed=true}
  }
  if(changed)await s.run("INSERT INTO applicant_libraries VALUES (?,1,UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE version=version+1,updatedAt=UTC_TIMESTAMP(3)",[id]);
  return {state:await readLibrary(s,id),...receipt};
}
