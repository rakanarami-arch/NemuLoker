import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {pathToFileURL} from "node:url";
import path from "node:path";
import mariadb from "mariadb";
import {withScratch,prisma,seed,executor,sourceRoot} from "./database-core.mjs";
import {cleanupExpired} from "../runtime/cleanup.mjs";

export async function verifyFreshDatabase(){return withScratch("cleanup",async config=>{
  const migration=await prisma(["migrate","deploy"],config);assert.equal(migration.code,0,"Migrasi database kosong gagal: "+migration.output);
  for(let i=0;i<2;i++){const result=await seed(config);assert.equal(result.code,0,"Seed gagal: "+result.output)}
  const connection=await mariadb.createConnection(config);let locker;
  try{
    const [{count}]=await connection.query("SELECT COUNT(*) AS count FROM jobs");assert.equal(Number(count),20);
    const ids={expired:randomUUID(),active:randomUUID(),expiredCv:randomUUID(),activeCv:randomUUID(),user:randomUUID(),expiredAdmin:randomUUID(),activeAdmin:randomUUID(),expiredVerification:randomUUID(),activeVerification:randomUUID()};
    for(const [id,modifier] of [[ids.expired,"SUB"],[ids.active,"ADD"]])await connection.query("INSERT INTO search_sessions (id,expiresAt) VALUES (?,DATE_"+modifier+"(UTC_TIMESTAMP(3),INTERVAL 1 HOUR))",[id]);
    for(const id of [ids.expired,ids.active]){await connection.query("INSERT INTO applicant_profiles (sessionId,first) VALUES (?,?)",[id,"QA database"]);await connection.query("INSERT INTO session_availability VALUES (?,0,5,540,720)",[id]);await connection.query("INSERT INTO applicant_libraries VALUES (?,1,UTC_TIMESTAMP(3))",[id]);await connection.query("INSERT INTO saved_jobs VALUES (?,'demo-01',UTC_TIMESTAMP(3))",[id]);await connection.query("INSERT INTO application_journal VALUES (?,'demo-01','Disiapkan',UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))",[id])}
    const original=Buffer.from([0,1,2,128,254,255]);
    for(const [cv,session] of [[ids.expiredCv,ids.expired],[ids.activeCv,ids.active]])await connection.query("INSERT INTO profile_cvs VALUES (?,?,?,'qa.docx','test/data',?,?)",[cv,session,"1",original.length,original]);
    await connection.query("INSERT INTO cv_reviews VALUES (?,?,'demo-01','1',1,?,'{}',UTC_TIMESTAMP(3))",[randomUUID(),ids.expiredCv,randomUUID()]);
    await connection.query("INSERT INTO user (id,name,email,emailVerified,createdAt,updatedAt,role,twoFactorEnabled) VALUES (?,'QA database',?,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3),'curator',0)",[ids.user,ids.user+"@example.test"]);
    for(const [id,modifier] of [[ids.expiredAdmin,"SUB"],[ids.activeAdmin,"ADD"]])await connection.query("INSERT INTO session (id,userId,token,expiresAt,createdAt,updatedAt) VALUES (?,?,?,DATE_"+modifier+"(UTC_TIMESTAMP(3),INTERVAL 1 HOUR),UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))",[id,ids.user,randomUUID()]);
    for(const [id,modifier] of [[ids.expiredVerification,"SUB"],[ids.activeVerification,"ADD"]])await connection.query("INSERT INTO verification (id,identifier,value,expiresAt) VALUES (?,'qa','qa',DATE_"+modifier+"(UTC_TIMESTAMP(3),INTERVAL 1 HOUR))",[id]);
    locker=await mariadb.createConnection(config);await locker.query("SELECT GET_LOCK(?,0)",["nemu-cleanup:"+config.database]);
    assert.equal((await cleanupExpired(executor(connection))).skipped,true,"Pembersihan bersamaan harus dilewati");
    await locker.query("SELECT RELEASE_LOCK(?)",["nemu-cleanup:"+config.database]);await locker.end();locker=null;
    await connection.beginTransaction();let cleaned;try{cleaned=await cleanupExpired(executor(connection));await connection.commit()}catch(error){await connection.rollback();throw error}
    assert.deepEqual(cleaned,{skipped:false,applicant:1,admin:1,verification:1});
    for(const [table,column,id] of [["applicant_profiles","sessionId",ids.expired],["session_availability","sessionId",ids.expired],["applicant_libraries","sessionId",ids.expired],["saved_jobs","sessionId",ids.expired],["application_journal","sessionId",ids.expired],["profile_cvs","id",ids.expiredCv],["cv_reviews","cvId",ids.expiredCv],["session","id",ids.expiredAdmin],["verification","id",ids.expiredVerification]]){
      const [{count}]=await connection.query("SELECT COUNT(*) AS count FROM `"+table+"` WHERE `"+column+"`=?",[id]);assert.equal(Number(count),0,"Data kedaluwarsa tertinggal: "+table);
    }
    const [cv]=await connection.query("SELECT bytes FROM profile_cvs WHERE id=?",[ids.activeCv]);assert.ok(Buffer.from(cv.bytes).equals(original),"CV sesi aktif berubah");
    for(const [table,id] of [["search_sessions",ids.active],["session",ids.activeAdmin],["verification",ids.activeVerification],["user",ids.user]]){const [{count}]=await connection.query("SELECT COUNT(*) AS count FROM `"+table+"` WHERE id=?",[id]);assert.equal(Number(count),1,"Data aktif terhapus: "+table)}
    assert.deepEqual(await cleanupExpired(executor(connection)),{skipped:false,applicant:0,admin:0,verification:0});
    const diff=await prisma(["migrate","diff","--from-config-datasource","--to-schema",path.join(sourceRoot,"prisma/schema.prisma"),"--exit-code"],config);assert.equal(diff.code,0,diff.output);
    for(const table of ["applicant_libraries","saved_jobs","application_journal"]){const [{count}]=await connection.query("SELECT COUNT(*) AS count FROM "+table+" WHERE sessionId=?",[ids.active]);assert.equal(Number(count),1,"Simpanan sesi aktif berubah: "+table)}
    const [{migrations}]=await connection.query("SELECT COUNT(*) AS migrations FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL");
    return {migrations:Number(migrations),seedRuns:2,jobs:20,cleanup:{expiredRemoved:true,activePreserved:true,cvCascade:true,libraryCascade:true,lock:true,idempotent:true},schemaMatches:true};
  }finally{await locker?.end();await connection.end()}
})}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){try{console.log(JSON.stringify(await verifyFreshDatabase(),null,2))}catch(error){console.error(error.message);process.exitCode=1}}
