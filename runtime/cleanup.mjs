// Use one pinned connection (transaction executor) for advisory lock ownership.
export async function cleanupExpired(s,{batchSize=200,maxBatches=20}={}) {
  if(!Number.isInteger(batchSize)||batchSize<1||batchSize>1000||!Number.isInteger(maxBatches)||maxBatches<1||maxBatches>50)throw Error("Batas pembersihan tidak valid.");
  const [{name}]=await s.rows("SELECT DATABASE() AS name");
  const lock="nemu-cleanup:"+name;
  const [{acquired}]=await s.rows("SELECT GET_LOCK(?,0) AS acquired",[lock]);
  if(Number(acquired)!==1)return {skipped:true,applicant:0,admin:0,verification:0};
  const result={skipped:false,applicant:0,admin:0,verification:0};
  try{
    await s.run("DELETE FROM user WHERE role='applicant' AND emailVerified=0 AND createdAt<DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 7 DAY) LIMIT "+batchSize);
    // Account libraries have no guest expiry; only their temporary profile/CV
    // expires. The next account read enforces the same boundary immediately.
    for(const table of ["profile_cvs","applicant_profiles","session_availability"])await s.run("DELETE data FROM "+table+" data JOIN search_sessions owner ON owner.id=data.sessionId WHERE owner.userId IS NOT NULL AND owner.profileExpiresAt<=UTC_TIMESTAMP(3)");
    await s.run("UPDATE search_sessions SET profileExpiresAt=NULL WHERE userId IS NOT NULL AND profileExpiresAt<=UTC_TIMESTAMP(3)");
    for(const [kind,table] of [["applicant","search_sessions"],["admin","session"],["verification","verification"]]){
      for(let i=0;i<maxBatches;i++){
        const count=Number(await s.run("DELETE FROM `"+table+"` WHERE expiresAt<=UTC_TIMESTAMP(3) LIMIT "+batchSize));
        result[kind]+=count;if(count<batchSize)break;
      }
    }
    return result;
  }finally{await s.rows("SELECT RELEASE_LOCK(?) AS released",[lock])}
}
export async function runCleanup(){const {transaction}=await import("./database.mjs");return transaction(s=>cleanupExpired(s),{maxWait:15000,timeout:45000})}
