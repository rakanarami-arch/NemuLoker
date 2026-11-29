import type { DB } from "./server";
import type { Profile } from "./domain";
const fields = [
  "first",
  "last",
  "phone",
  "email",
  "birth",
  "age",
  "education",
  "level",
  "interests",
] as const;
export async function readProfile(s: DB, id: string): Promise<Profile> {
  const [r] = await s.rows(
    "SELECT first,last,phone,email,DATE_FORMAT(birth,'%Y-%m-%d') birth,age,education,level,interests FROM applicant_profiles WHERE sessionId=?",
    [id],
  );
  const slots = await s.rows(
    "SELECT dayIndex,startMinute,endMinute FROM session_availability WHERE sessionId=? ORDER BY ordinal",
    [id],
  );
  return {
    ...Object.fromEntries(
      Object.entries(r ?? {}).filter(([, v]) => v !== null),
    ),
    slots: slots.map((s) => ({
      day: Number(s.dayIndex),
      start: Number(s.startMinute),
      end: Number(s.endMinute),
    })),
  };
}
export async function saveProfile(s: DB, id: string, p: Profile) {
  await s.run(
    "INSERT INTO applicant_profiles (sessionId," +
      fields.join(",") +
      ") VALUES (?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE " +
      fields.map((k) => k + "=VALUES(" + k + ")").join(","),
    [id, ...fields.map((k) => p[k] ?? null)],
  );
  await s.run("DELETE FROM session_availability WHERE sessionId=?", [id]);
  for (const [i, slot] of (p.slots ?? []).entries())
    await s.run("INSERT INTO session_availability VALUES (?,?,?,?,?)", [
      id,
      i,
      slot.day,
      slot.start,
      slot.end,
    ]);
}
