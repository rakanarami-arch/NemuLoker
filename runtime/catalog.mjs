import { randomUUID } from "node:crypto";
export async function recordTerms(s, id, version, d, actor, evidence) {
  await s.run(
    "INSERT INTO job_reviews VALUES (?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))",
    [
      randomUUID(),
      id,
      version,
      d.channel,
      d.light,
      d.students,
      actor,
      evidence,
    ],
  );
  await s.run("DELETE FROM job_shift_options WHERE jobId=?", [id]);
  for (const [i, option] of d.shifts.entries()) {
    const opt = randomUUID();
    await s.run("INSERT INTO job_shift_options VALUES (?,?,?)", [
      opt,
      id,
      i + 1,
    ]);
    for (const slot of option)
      await s.run("INSERT INTO job_shift_windows VALUES (?,?,?,?,?,?)", [
        randomUUID(),
        opt,
        slot.day,
        slot.start,
        slot.end,
        "Asia/Jakarta",
      ]);
  }
}
export async function recordPlacement(s, id, d) {
  await s.run(
    "INSERT INTO job_worksites VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))",
    [randomUUID(), id, d.city, d.address, d.lat, d.lng, d.confirmed],
  );
}
export async function recordEmployer(s, id, actor, reason, verified = true) {
  await s.run(
    "INSERT INTO employer_verifications VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))",
    [randomUUID(), id, verified, actor, reason],
  );
}
