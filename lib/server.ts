import "server-only";
import { readProfile } from "./profile-store";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { cookies, headers } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import type { Profile, Job } from "./domain";
export type Row = Record<string, any>;
export type DB = {
  rows: (sql: string, params?: unknown[]) => Promise<Row[]>;
  run: (sql: string, params?: unknown[]) => Promise<number>;
};
export async function runtime(name: "database" | "auth" | "applicant-auth") {
  return import(
    /* webpackIgnore: true */ pathToFileURL(
      join(process.cwd(), "runtime", name + ".mjs"),
    ).href
  );
}
export async function db(): Promise<DB> {
  return (await runtime("database")).db;
}
export async function tx<T>(fn: (s: DB) => Promise<T>): Promise<T> {
  return (await runtime("database")).transaction(fn);
}
export const parse = <T>(v: unknown): T =>
  typeof v === "string" ? JSON.parse(v) : (v as T);
export async function jobs(s?: DB): Promise<Job[]> {
  const rows = await (s ?? (await db())).rows(
    `SELECT j.*, e.name AS company, e.verified, r.light,r.students,r.channel,
    site.city,site.address,site.lat,site.lng,site.confirmed,
    (SELECT JSON_ARRAYAGG((SELECT JSON_ARRAYAGG(JSON_OBJECT('day',w.dayIndex,'start',w.startMinute,'end',w.endMinute) ORDER BY w.dayIndex,w.startMinute) FROM job_shift_windows w WHERE w.optionId=o.id) ORDER BY o.ordinal) FROM job_shift_options o WHERE o.jobId=j.id) AS options
    FROM jobs j JOIN employers e ON j.employerId=e.id
    LEFT JOIN job_reviews r ON r.jobId=j.id AND r.version=j.version
    LEFT JOIN job_worksites site ON site.id=(SELECT MIN(ws.id) FROM job_worksites ws WHERE ws.jobId=j.id)
    ORDER BY j.id`,
  );
  return rows.map(
    (r) =>
      ({
        ...parse<object>(r.details),
        channel: !!r.channel,
        light: !!r.light,
        students: r.students === null ? null : !!r.students,
        shifts: r.options ? parse(r.options) : [],
        city: r.city ?? "Belum dicantumkan",
        address: r.address ?? "Belum dicantumkan",
        lat: r.lat ?? null,
        lng: r.lng ?? null,
        confirmed: !!r.confirmed,
        id: r.id,
        title: r.title,
        company: r.company,
        verified: !!r.verified,
        status: r.status,
        version: Number(r.version),
        reviewedAt: new Date(r.reviewedAt).toISOString(),
        deadline: r.deadline ? new Date(r.deadline).toISOString() : null,
      }) as Job,
  );
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export async function owner(s?: DB, lock = false) {
  const jar=await cookies();
  if(jar.getAll().some(cookie=>cookie.name.includes("nemu_applicant"))){
    const session=await applicant();if(!session)return null;
    const conn=s??await db();
    const [row]=await conn.rows("SELECT a.id FROM search_sessions a JOIN user u ON u.id=a.userId JOIN session login ON login.userId=u.id WHERE u.id=? AND u.role='applicant' AND u.emailVerified=1 AND login.token=? AND login.expiresAt>UTC_TIMESTAMP(3) AND a.expiresAt IS NULL"+(lock?" FOR UPDATE":""),[session.user.id,session.session.token]);
    if(!row)return null;
    const {purgeProfile}=await import("@/runtime/applicant-data.mjs");await purgeProfile(conn,row.id);
    return {id:String(row.id),profile:await readProfile(conn,row.id),account:true,userId:String(session.user.id)};
  }
  const token = (await cookies()).get("nemu_pelamar")?.value;
  if (!token) return null;
  const conn = s ?? (await db());
  const [row] = await conn.rows(
    "SELECT id FROM search_sessions WHERE id=? AND expiresAt>UTC_TIMESTAMP(3)" +
      (lock ? " FOR UPDATE" : ""),
    [hash(token)],
  );
  return row
    ? { id: String(row.id), profile: await readProfile(conn, row.id) }
    : null;
}
export async function newOwner(s: DB) {
  if((await cookies()).getAll().some(cookie=>cookie.name.includes("nemu_applicant"))){
    const session=await applicant();if(!session)throw Error("Sesi akun berakhir. Masuk kembali atau pilih Lanjut sebagai tamu.");
    const {ensureAccountOwner}=await import("@/runtime/applicant-data.mjs");const id=await ensureAccountOwner(s,session.user.id);
    return {id,profile:{} as Profile,account:true,userId:String(session.user.id)};
  }
  const token = randomBytes(32).toString("base64url"),
    id = hash(token);
  await s.run(
    "INSERT INTO search_sessions (id,expiresAt) VALUES (?,DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 24 HOUR))",
    [id],
  );
  (await cookies()).set("nemu_pelamar", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.BETTER_AUTH_URL?.startsWith("https:"),
    path: "/",
    maxAge: 86400,
  });
  return { id, profile: {} as Profile };
}
export async function applicant(){
  if(!(await cookies()).getAll().some(cookie=>cookie.name.includes("nemu_applicant")))return null;
  return (await runtime("applicant-auth")).applicantSession(await headers());
}
export async function admin() {
  if (!(await cookies()).getAll().some((c) => c.name.includes("nemu_admin")))
    return null;
  const { auth } = await runtime("auth");
  const session = await auth.api.getSession({ headers: await headers() });
  return session &&
    Date.now() - new Date(session.session.createdAt).getTime() < 8 * 3600000 &&
    session.user.role === "curator" &&
    session.user.twoFactorEnabled
    ? session.user.id
    : null;
}
export function sameSite(req: Request) {
  return req.headers.get("origin") === process.env.BETTER_AUTH_URL;
}
export async function metric(key: string, s?: DB) {
  await (s ?? (await db())).run(
    "INSERT INTO usage_daily (id,count) VALUES (?,1) ON DUPLICATE KEY UPDATE count=count+1",
    [new Date().toISOString().slice(0, 10) + "/" + key],
  );
}
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
