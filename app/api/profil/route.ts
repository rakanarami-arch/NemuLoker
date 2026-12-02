import { saveProfile } from "@/lib/profile-store";
import { permitted } from "@/lib/rate";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { owner, newOwner, privateHeaders, sameSite, tx } from "@/lib/server";
import { returnPath } from "@/lib/navigation";
import { validateCv } from "@/lib/cv-files";
import { MAX_CV_BYTES } from "@/lib/cv-limits";
import {activateProfile} from "@/runtime/applicant-data.mjs";
const optional = z.string().trim().max(160).optional();
const schema = z.object({
  first: optional,
  last: optional,
  phone: z
    .string()
    .regex(/^[+\d\s()-]{5,24}$/)
    .optional(),
  email: z.email().max(160).optional(),
  age: z.coerce.number().int().min(0).max(120).optional(),
  birth: z.iso
    .date()
    .refine(
      (x) => x <= new Date().toISOString().slice(0, 10) && x >= "1900-01-01",
    )
    .optional(),
  education: z.enum(["siswa", "lulusan", "lain"]).optional(),
  level: z.enum(["SD", "SMP", "SMA/SMK", "Diploma/Sarjana"]).optional(),
  interests: optional,
  slots: z
    .array(
      z
        .object({
          day: z.number().int().min(0).max(6),
          start: z.number().int().min(0).max(1439),
          end: z.number().int().min(0).max(1439),
        })
        .refine((x) => x.start !== x.end),
    )
    .max(21),
});
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status, headers: privateHeaders });
export async function GET() {
  return tx(async (s) => {
    const session = await owner(s, true);
    if (!session) return fail("Sesi tidak tersedia.", 401);
    const [cv] = await s.rows(
      "SELECT bytes,name,mime FROM profile_cvs WHERE sessionId=?",
      [session.id],
    );
    return cv
      ? new Response(new Uint8Array(cv.bytes), {
          headers: {
            ...privateHeaders,
            "Content-Type": cv.mime,
            "Content-Disposition":
              "attachment; filename*=UTF-8''" + encodeURIComponent(cv.name),
          },
        })
      : fail("CV belum tersedia.", 404);
  });
}
export async function POST(req: Request) {
  if (!sameSite(req)) return fail("Asal permintaan tidak sesuai.", 403);
  if (!permitted("profil", 100))
    return fail("Terlalu banyak permintaan. Tunggu sebentar.", 429);
  const limit = MAX_CV_BYTES + 32768;
  if (Number(req.headers.get("content-length")) > limit)
    return fail("Batas berkas 4 MB.", 413);
  try {
    const reader = req.body?.getReader();
    if (!reader) return fail("Formulir kosong.");
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) {
        await reader.cancel();
        return fail("Batas berkas 4 MB.", 413);
      }
      chunks.push(value);
    }
    const form = await new Response(Buffer.concat(chunks), {
        headers: { "content-type": req.headers.get("content-type") ?? "" },
      }).formData(),
      action = form.get("action"),
      asal = returnPath(form.get("asal"));
    const file = form.get("file");
    if (action === "upload" && !(file instanceof File))
      return fail("Pilih berkas terlebih dahulu.");
    let cv;
    try {
      cv = action === "upload" ? await validateCv(file as File) : null;
    } catch {
      return fail(
        "CV gagal diperiksa. Pilih PDF atau DOCX biasa hingga 4 MB dan maksimal 20 halaman. Lampiran sebelumnya tetap tersimpan.",
      );
    }
    const minutes = (v: FormDataEntryValue) => {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v))) return NaN;
      const [h, m] = String(v).split(":").map(Number);
      return h * 60 + m;
    };
    const starts = form.getAll("start"),
      ends = form.getAll("end");
    const fields = Object.fromEntries(
      [...form.entries()].filter(([, v]) => typeof v === "string" && v !== ""),
    );
    const p =
      action === "save"
        ? schema.parse({
            ...fields,
            slots: form.getAll("day").map((v, i) => ({
              day: Number(v),
              start: minutes(starts[i]),
              end: minutes(ends[i]),
            })),
          })
        : null;
    return await tx(async (s) => {
      const existing=await owner(s,true);
      if(!existing&&(await cookies()).getAll().some(cookie=>cookie.name.includes("nemu_applicant")))return fail("Sesi akun berakhir. Masuk kembali atau pilih Lanjut sebagai tamu.",401);
      const session = existing ?? (p || cv ? await newOwner(s) : null);
      if (!session) return fail("Sesi berakhir.", 401);
      if(p||cv)await activateProfile(s,session.id);
      if (p) await saveProfile(s, session.id, p);
      else if (cv) {
        await s.run("DELETE FROM profile_cvs WHERE sessionId=?", [session.id]);
        await s.run("INSERT INTO profile_cvs VALUES (?,?,?,?,?,?,?)", [
          randomUUID(),
          session.id,
          randomUUID(),
          cv.name,
          cv.mime,
          cv.bytes.length,
          cv.bytes,
        ]);
      } else if (action === "deleteCv")
        await s.run("DELETE FROM profile_cvs WHERE sessionId=?", [session.id]);
      else if (action === "erase") {
        if("account" in session&&session.account){
          for(const table of ["profile_cvs","applicant_profiles","session_availability"])await s.run("DELETE FROM "+table+" WHERE sessionId=?",[session.id]);
          await s.run("UPDATE search_sessions SET profileExpiresAt=NULL WHERE id=?",[session.id]);
        }else{
          await s.run("DELETE FROM search_sessions WHERE id=?", [session.id]);
          (await cookies()).delete("nemu_pelamar");
        }
      } else return fail("Pilihan tidak dikenal.");
      return Response.json(
        {
          next:
            p || action === "erase"
              ? asal
              : "/profil?asal=" + encodeURIComponent(asal),
        },
        { headers: privateHeaders },
      );
    });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return Response.json(
        {
          error: "Periksa kolom yang ditandai, lalu simpan kembali.",
          fields: Object.fromEntries(
            e.issues.map((issue) => [
              String(issue.path[0]),
              issue.path[0] === "slots"
                ? "Periksa jam mulai dan selesai. Keduanya harus berbeda."
                : "Isian belum sesuai. Periksa format dan batas nilai pada kolom ini.",
            ]),
          ),
        },
        { status: 400, headers: privateHeaders },
      );
    }
    return fail("Permintaan gagal. Coba lagi.", 503);
  }
}
