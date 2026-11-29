import { randomUUID } from "node:crypto";
import { recordEmployer, recordTerms, recordPlacement } from "./catalog.mjs";
import { employerState } from "./employer-state.mjs";
export class Conflict extends Error {}
export async function curate(s, actor, change) {
  try{return await decide(s,actor,change)}catch(error){
    // MariaDB can reject a locking read after another transaction changed
    // the row. Surface that race as a stale decision, never retry a revocation
    // automatically against data the administrator has not reviewed.
    const codes=[error.errno,error.meta?.code,error.meta?.driverAdapterError?.cause?.originalCode].map(String);
    if(error.code==="P2034"||codes.some(code=>["1020","1205","1213"].includes(code))||
      (error.code==="P2010"&&/Code: [^0-9]*(1020|1205|1213)[^0-9]/.test(error.message)))
      throw new Conflict("Keputusan lain sedang mengubah data ini. Muat ulang halaman dan periksa kembali sebelum menyimpan.");
    throw error;
  }
}
async function decide(s,actor,change){
  const {
    action,
    reason,
    title,
    id,
    version,
    status,
    reportId,
    light,
    students,
    diploma,
  } = change;
  if(action==="revoke-employer"){
    if(change.confirmRevocation!==true||typeof reason!=="string"||reason.trim().length<4||reason.length>191)
      throw new Conflict("Isi alasan dan konfirmasikan pencabutan verifikasi terlebih dahulu.");
    const employer=await employerState(s,id,true);
    if(!employer||!employer.verified||employer.revision!==change.employerRevision)
      throw new Conflict("Data pemberi kerja atau lowongannya sudah berubah. Muat ulang halaman dan periksa kembali sebelum mencabut verifikasi.");
    const positions=await s.rows("SELECT * FROM jobs WHERE employerId=? ORDER BY id FOR UPDATE",[id]);
    await s.run("UPDATE employers SET verified=0,verifiedAt=UTC_TIMESTAMP(3),evidence=? WHERE id=?",[reason,id]);
    await recordEmployer(s,id,actor,reason,false);
    for(const job of positions){
      const details=typeof job.details==="string"?JSON.parse(job.details):job.details;
      details.channel=false;details.light=false;details.students=null;
      const next=job.status==="published"?"held":job.status;
      // Invalidate draft/closed forms too, so none can republish from before revocation.
      await s.run("UPDATE jobs SET status=?,version=version+1,reviewedAt=UTC_TIMESTAMP(3),details=? WHERE id=?",[next,JSON.stringify(details),job.id]);
      await recordTerms(s,job.id,Number(job.version)+1,details,actor,reason);
      await audit(s,actor,job.id,job.status,next,reason);
    }
    return id;
  }
  if (action === "create") {
    await s.rows("SELECT id FROM employers WHERE id='demo-e0' FOR UPDATE");
    const next = randomUUID();
    const details = {
      channel: false,
      light: false,
      students: null,
      diploma: false,
      min: 18,
      max: null,
      amount: null,
      unit: "sif",
      experience: null,
      field: "Layanan",
      kind: "Paruh waktu",
      city: "Kota Bandung",
      address: "Belum dicantumkan",
      lat: null,
      lng: null,
      confirmed: false,
      tasks: change.tasks,
      shifts: [],
      complete: false,
      portfolioRequired: false,
    };
    await s.run(
      "INSERT INTO jobs VALUES (?,'demo-e0',?,'draft',1,UTC_TIMESTAMP(3),NULL,?)",
      [next, title, JSON.stringify(details)],
    );
    await recordTerms(s, next, 1, details, actor, reason);
    await recordPlacement(s, next, details);
    await audit(s, actor, next, "", "draft", reason);
    return next;
  }
  // Always lock parent before child, including publication, to avoid a
  // revoke/publish deadlock and make stale job versions fail after revocation.
  if(action!=="report"){
    const [reference]=await s.rows("SELECT employerId FROM jobs WHERE id=?",[id]);
    if(!reference)throw new Conflict("Posisi tidak ditemukan. Muat ulang halaman.");
    await s.rows("SELECT id FROM employers WHERE id=? FOR UPDATE",[reference.employerId]);
  }
  const [job] = await s.rows("SELECT * FROM jobs WHERE id=? FOR UPDATE", [id]);
  if (!job || Number(job.version) !== version)
    throw new Conflict("Posisi sudah berubah. Muat ulang sebelum melanjutkan.");
  if (action === "report") {
    if (
      !(await s.run(
        "UPDATE reports SET status='resolved' WHERE id=? AND jobId=? AND status='open'",
        [reportId, id],
      ))
    )
      throw new Conflict("Laporan telah diproses.");
    await audit(s, actor, id, job.status, job.status, reason);
    return id;
  }
  const d =
    typeof job.details === "string" ? JSON.parse(job.details) : job.details;
  if (change.terms)
    Object.assign(d, change.terms, {
      complete: change.terms.shifts.length > 0,
    });
  if (change.placement) {
    const place = change.placement;
    const same =
      place.address === d.address && place.lat === d.lat && place.lng === d.lng;
    Object.assign(d, place, {
      confirmed:
        place.lat !== null && (change.locationChecked || (same && d.confirmed)),
    });
    await s.run("DELETE FROM job_worksites WHERE jobId=?", [id]);
    await recordPlacement(s, id, d);
  }
  const publishing = status === "published";
  if (publishing) {
    if (!change.identity || !change.channel)
      throw new Conflict(
        "Konfirmasi identitas dan tujuan kanal demo terlebih dahulu.",
      );
    await s.run(
      "UPDATE employers SET verified=1,verifiedAt=UTC_TIMESTAMP(3),evidence=? WHERE id=?",
      [reason, job.employerId],
    );
    await recordEmployer(s, job.employerId, actor, reason);
    if (light && !d.shifts.length)
      throw new Conflict(
        "Konfirmasi rentang sif terlebih dahulu untuk jalur pelajar.",
      );
  }
  d.channel = publishing;
  d.light = publishing && light;
  d.students = publishing && students;
  d.diploma = diploma;
  if (
    !(await s.run(
      "UPDATE jobs SET status=?,deadline=?,version=version+1,reviewedAt=UTC_TIMESTAMP(3),details=? WHERE id=? AND version=?",
      [
        status,
        change.deadline === undefined ? job.deadline : change.deadline,
        JSON.stringify(d),
        id,
        version,
      ],
    ))
  )
    throw new Conflict("Versi tidak cocok.");
  await recordTerms(s, id, version + 1, d, actor, reason);
  await audit(s, actor, id, job.status, status, reason);
  return id;
}
async function audit(s, actor, id, before, after, reason) {
  await s.run(
    "INSERT INTO audit_events VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(3))",
    [randomUUID(), id, actor, before, after, reason],
  );
}
