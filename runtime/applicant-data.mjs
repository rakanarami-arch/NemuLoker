import {applicantAccountAllowed} from "../lib/account-policy.mjs";
import {randomUUID,createHash} from "node:crypto";
import {readLibrary,changeLibrary,LibraryError} from "./library.mjs";
export const guestId=token=>token?createHash("sha256").update(token).digest("hex"):null;
export async function ensureAccountOwner(s,userId){
  const [user]=await s.rows("SELECT id,role,email,emailVerified,createdAt FROM user WHERE id=? AND role='applicant' FOR UPDATE",[userId]);
  if(!applicantAccountAllowed(user))throw new LibraryError("Akun pelamar tidak tersedia.",401);
  await s.run("INSERT INTO search_sessions (id,expiresAt,userId,profileExpiresAt) VALUES (?,NULL,?,NULL) ON DUPLICATE KEY UPDATE userId=VALUES(userId)",[randomUUID(),userId]);
  const [row]=await s.rows("SELECT id FROM search_sessions WHERE userId=?",[userId]);return row.id;
}
export async function purgeProfile(s,id){
  const [current]=await s.rows("SELECT profileExpiresAt FROM search_sessions WHERE id=?",[id]);
  if(!current?.profileExpiresAt||new Date(current.profileExpiresAt).getTime()>Date.now())return;
  for(const table of ["profile_cvs","applicant_profiles","session_availability"])
    await s.run("DELETE data FROM "+table+" data JOIN search_sessions owner ON owner.id=data.sessionId WHERE owner.id=? AND owner.profileExpiresAt<=UTC_TIMESTAMP(3)",[id]);
  await s.run("UPDATE search_sessions SET profileExpiresAt=NULL WHERE id=? AND profileExpiresAt<=UTC_TIMESTAMP(3)",[id]);
}
export async function activateProfile(s,id){
  await purgeProfile(s,id);
  await s.run("UPDATE search_sessions SET profileExpiresAt=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 24 HOUR) WHERE id=? AND userId IS NOT NULL AND profileExpiresAt IS NULL",[id]);
}
export async function importGuest(s,userId,sourceId,expected){
  const targetId=await ensureAccountOwner(s,userId);
  if(!sourceId||sourceId===targetId)throw new LibraryError("Data guest tidak tersedia.",404);
  const [source]=await s.rows("SELECT id,expiresAt FROM search_sessions WHERE id=? AND userId IS NULL AND expiresAt>UTC_TIMESTAMP(3) FOR UPDATE",[sourceId]);
  if(!source)throw new LibraryError("Sesi guest sudah berakhir.",401);
  const guest=await readLibrary(s,sourceId),target=await readLibrary(s,targetId);
  if(guest.scope!==expected.guestScope||guest.revision!==expected.guestRevision||target.scope!==expected.scope||target.revision!==expected.revision)throw new LibraryError("Data berubah. Muat ulang sebelum memindahkan data guest.");
  const result=await changeLibrary(s,targetId,{action:"import",scope:target.scope,revision:target.revision,saved:guest.saved,journey:guest.journey});
  for(const [table,ids] of [["saved_jobs",result.acceptedSaved],["application_journal",result.acceptedJourney]])for(const id of ids)await s.run("DELETE FROM "+table+" WHERE sessionId=? AND jobId=?",[sourceId,id]);
  if(result.acceptedSaved.length||result.acceptedJourney.length)await s.run("INSERT INTO applicant_libraries VALUES (?,1,UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE version=version+1,updatedAt=UTC_TIMESTAMP(3)",[sourceId]);
  let profileMoved=false;
  if(expected.includeProfile){
    await purgeProfile(s,targetId);
    const [existing]=await s.rows("SELECT (SELECT COUNT(*) FROM applicant_profiles WHERE sessionId=?) + (SELECT COUNT(*) FROM profile_cvs WHERE sessionId=?) + (SELECT COUNT(*) FROM session_availability WHERE sessionId=?) AS count",[targetId,targetId,targetId]);
    if(Number(existing.count)===0){
      for(const table of ["applicant_profiles","profile_cvs","session_availability"])await s.run("UPDATE "+table+" SET sessionId=? WHERE sessionId=?",[targetId,sourceId]);
      await s.run("UPDATE search_sessions SET profileExpiresAt=? WHERE id=?",[source.expiresAt,targetId]);profileMoved=true;
    }
  }
  return {saved:result.acceptedSaved.length,journey:result.acceptedJourney.length,skipped:result.skipped,profileMoved};
}
