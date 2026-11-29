import {createHash} from "node:crypto";

// The employer lock serializes catalog decisions for the same company.
// Hash every audit ID: events with equal millisecond timestamps remain distinct.
export async function employerState(s,id,lock=false){
  const [employer]=await s.rows("SELECT * FROM employers WHERE id=?"+(lock?" FOR UPDATE":""),[id]);
  if(!employer)return null;
  const jobs=await s.rows("SELECT id,status,version FROM jobs WHERE employerId=? ORDER BY id",[id]);
  const events=await s.rows("SELECT id FROM employer_verifications WHERE employerId=? ORDER BY id",[id]);
  const revision=createHash("sha256").update(JSON.stringify([
    employer.id,!!employer.verified,new Date(employer.verifiedAt).toISOString(),employer.evidence,
    jobs.map(job=>[job.id,job.status,Number(job.version)]),events.map(event=>event.id),
  ])).digest("hex");
  return {id:employer.id,name:employer.name,verified:!!employer.verified,revision,
    total:jobs.length,published:jobs.filter(job=>job.status==="published").length};
}
