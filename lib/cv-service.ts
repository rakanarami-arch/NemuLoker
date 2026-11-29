import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, jobs, owner, parse, privateHeaders, sameSite, tx } from "./server";
import type { DB } from "./server";
import { eligibility } from "./domain";
import { assessCv, DOCX, exportCv, CV_RUBRIC_VERSION } from "./cv";
import type { CvAssessment, CvChoice } from "./cv";
const uuid = z.uuid();
const choices = z
  .array(
    z
      .object({
        block: z.number().int().min(0).max(255),
        action: z.enum(["accept", "edit", "skip"]),
        text: z.string().max(5000).optional(),
      })
      .strict(),
  )
  .max(3);
const draftSchema = z
  .object({
    id: uuid,
    revision: z.number().int().nonnegative(),
    choices,
    confirmed: z.boolean(),
  })
  .strict();
const inputSchema = z
  .object({
    jobId: z.string().min(1).max(191),
    jobVersion: z.number().int(),
    cvVersion: z.string().min(1).max(191),
    consent: z.literal(true),
    requestKey: uuid,
    previousId: uuid.optional(),
    choices: choices.optional(),
    confirmed: z.boolean().optional(),
    revision: z.number().int().nonnegative().optional(),
  })
  .strict();
type Input = z.infer<typeof inputSchema>;
type Stored = {
  state: "working" | "ready" | "failed";
  assessment?: CvAssessment;
  choices: CvChoice[];
  revision: number;
  confirmed: boolean;
  previousId?: string;
  root?: string;
};
class Problem extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const stale = () =>
  new Problem(
    409,
    "Posisi, CV, atau draf berubah. Muat ulang dan tinjau kembali.",
  );
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: privateHeaders });

async function boundedBody(req: Request) {
  if (!sameSite(req)) throw new Problem(403, "Asal permintaan tidak valid.");
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    throw new Problem(415, "Kirim formulir dalam format JSON.");
  const reader = req.body?.getReader();
  if (!reader) throw new Problem(400, "Formulir kosong.");
  let length = 0;
  const parts: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 32000) {
      await reader.cancel();
      throw new Problem(413, "Teks revisi terlalu panjang.");
    }
    parts.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8")) as unknown;
  } catch {
    throw new Problem(400, "Periksa kembali formulir.");
  }
}
async function safe(action: () => Promise<Response>) {
  try {
    return await action();
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.status);
    if (e instanceof z.ZodError)
      return json(
        { error: "Periksa kembali versi CV, persetujuan, dan isian." },
        400,
      );
    return json({ error: "Ulasan belum dapat diproses. Coba lagi." }, 503);
  }
}
async function current(s: DB, input: Input) {
  const session = await owner(s, true);
  if (!session)
    throw new Problem(401, "Sesi berakhir. Siapkan kembali profil dan CV.");
  await s.rows("SELECT id FROM jobs WHERE id=? FOR UPDATE", [input.jobId]);
  const job = (await jobs(s)).find((j) => j.id === input.jobId);
  if (!job || job.version !== input.jobVersion) throw stale();
  const reason = eligibility(job, session.profile);
  if (reason) throw new Problem(403, reason);
  const [cv] = await s.rows(
    "SELECT id,version,mime FROM profile_cvs WHERE sessionId=? FOR UPDATE",
    [session.id],
  );
  if (!cv || cv.version !== input.cvVersion) throw stale();
  return { cv, job, session };
}
async function owned(s: DB, id: string, sessionId: string) {
  const [row] = await s.rows(
    "SELECT r.* FROM cv_reviews r JOIN profile_cvs c ON c.id=r.cvId JOIN jobs j ON j.id=r.jobId WHERE r.id=? AND c.sessionId=? AND r.cvVersion=c.version AND r.jobVersion=j.version FOR UPDATE",
    [id, sessionId],
  );
  if (!row)
    throw new Problem(
      404,
      "Ulasan sudah dihapus atau tidak tersedia pada sesi ini.",
    );
  return { row, stored: parse<Stored>(row.result) };
}
function requireCurrent(stored: Stored) {
  if (stored.assessment?.rubric !== CV_RUBRIC_VERSION)
    throw new Problem(409,"Aturan penilaian diperbarui. Nilai CV kembali sebelum menyimpan revisi atau mengunduh salinan.");
}
function output(id: string, stored: Stored) {
  if (stored.state !== "ready" || !stored.assessment)
    throw new Problem(409, "Ulasan belum siap. Coba lagi.");
  const outdated=stored.assessment.rubric!==CV_RUBRIC_VERSION;
  return {
    id,
    assessment: outdated ? {...stored.assessment,suggestions:[],notices:["Hasil ini memakai aturan penilaian lama. Nilai CV kembali sebelum menerima saran atau mengunduh revisi."]} : stored.assessment,
    revision: stored.revision,
    choices: outdated ? [] : stored.choices,
    confirmed: outdated ? false : stored.confirmed,
    outdated,
  };
}
async function prepare(input: Input) {
  return tx(async (s) => {
    const { cv, job, session } = await current(s, input);
    const [existing] = await s.rows(
      "SELECT * FROM cv_reviews WHERE cvId=? AND requestKey=?",
      [cv.id, input.requestKey],
    );
    if (
      existing &&
      (existing.jobId !== job.id || existing.jobVersion !== job.version)
    )
      throw stale();
    if (existing) {
      const stored = parse<Stored>(existing.result);
      if (stored.previousId !== input.previousId) throw stale();
      if (stored.state !== "failed")
        return { cached: output(existing.id, stored) };
    }
    const [quota] = await s.rows(
      "SELECT COUNT(*) AS n FROM cv_reviews WHERE cvId=? AND createdAt>DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 5 MINUTE)",
      [cv.id],
    );
    if (Number(quota.n) >= 5)
      throw new Problem(
        429,
        "Batas lima ulasan dalam lima menit tercapai. Tunggu lalu coba lagi.",
      );
    let parent: Stored | undefined;
    if (input.previousId) {
      const prior = await owned(s, input.previousId, session.id);
      parent = prior.stored;
      requireCurrent(parent);
      if (
        prior.row.jobId !== job.id ||
        prior.row.jobVersion !== job.version ||
        parent.revision !== input.revision
      )
        throw stale();
      output(input.previousId, parent);
    }
    const [source] = await s.rows("SELECT bytes FROM profile_cvs WHERE id=?", [
      cv.id,
    ]);
    const id = randomUUID();
    const stored: Stored = {
      state: "working",
      revision: 0,
      choices: [],
      confirmed: false,
      previousId: input.previousId,
      root: parent?.root ?? id,
    };
    if (existing) {
      // Keep failed attempts for quota accounting while permitting a retry with the same request key.
      await s.run("UPDATE cv_reviews SET requestKey=? WHERE id=?", [
        randomUUID(),
        existing.id,
      ]);
    }
    await s.run(
      "INSERT INTO cv_reviews (id,cvId,jobId,cvVersion,jobVersion,requestKey,result,createdAt) VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))",
      [
        id,
        cv.id,
        job.id,
        cv.version,
        job.version,
        input.requestKey,
        JSON.stringify(stored),
      ],
    );
    return {
      id,
      stored,
      source: Buffer.from(source.bytes),
      mime: String(cv.mime),
      job,
      parent,
      profile: session.profile,
    };
  });
}
export function postReview(req: Request) {
  return safe(async () => {
    const input = inputSchema.parse(await boundedBody(req));
    const start = await prepare(input);
    if ("cached" in start) return json(start.cached);
    const { id, job, profile, stored } = start;
    let assessment: CvAssessment;
    try {
      const bytes = start.parent?.assessment
        ? await exportCv(
            start.parent.assessment,
            input.choices ?? [],
            input.confirmed === true,
          )
        : start.source;
      assessment = await assessCv(
        bytes,
        start.parent ? DOCX : start.mime,
        job,
        [
          profile.first,
          profile.last,
          profile.email,
          profile.phone,
          profile.birth,
        ].filter((v): v is string => Boolean(v)),
      );
    } catch (e) {
      await (
        await db()
      ).run("UPDATE cv_reviews SET result=? WHERE id=?", [
        JSON.stringify({ ...stored, state: "failed" }),
        id,
      ]);
      // Only module-authored recovery messages cross the HTTP boundary.
      const message =
        e instanceof Error &&
        /^(Teks CV|Deskripsi tugas|Tim perlu|Model privat|Ollama belum|Kutipan model|Usulan tidak|Rincian |Berkas gagal|Tinjau semua|Saran sudah|Isi usulan)/.test(
          e.message,
        )
          ? e.message
          : "Gagal membaca CV. Coba lagi dengan DOCX satu kolom.";
      throw new Problem(422, message);
    }
    return tx(async (s) => {
      const { session } = await current(s, input);
      const reservation = await owned(s, id, session.id);
      if (reservation.stored.state !== "working") throw stale();
      if (input.previousId) {
        const parent = await owned(s, input.previousId, session.id);
        if (parent.stored.revision !== input.revision) throw stale();
      }
      const ready: Stored = { ...stored, state: "ready", assessment };
      await s.run("UPDATE cv_reviews SET result=? WHERE id=?", [
        JSON.stringify(ready),
        id,
      ]);
      return json(output(id, ready));
    });
  });
}
export function getReview(req: Request) {
  return safe(async () => {
    const jobId = new URL(req.url).searchParams.get("posisi");
    if (!jobId || jobId.length > 191)
      throw new Problem(400, "Pilih posisi yang dinilai.");
    return tx(async (s) => {
      const session = await owner(s, true);
      if (!session) throw new Problem(401, "Sesi berakhir.");
      const [row] = await s.rows(
        "SELECT r.id,r.result FROM cv_reviews r JOIN profile_cvs c ON c.id=r.cvId JOIN jobs j ON j.id=r.jobId WHERE c.sessionId=? AND r.jobId=? AND r.cvVersion=c.version AND r.jobVersion=j.version AND JSON_UNQUOTE(JSON_EXTRACT(r.result,'$.state'))='ready' ORDER BY r.createdAt DESC LIMIT 1",
        [session.id, jobId],
      );
      return json(row ? output(row.id, parse<Stored>(row.result)) : null);
    });
  });
}
export function deleteReview(req: Request) {
  return safe(async () => {
    const { id } = z
      .object({ id: uuid })
      .strict()
      .parse(await boundedBody(req));
    return tx(async (s) => {
      const session = await owner(s, true);
      if (!session) throw new Problem(401, "Sesi berakhir.");
      const { row, stored } = await owned(s, id, session.id);
      await s.run(
        "DELETE FROM cv_reviews WHERE cvId=? AND (id=? OR JSON_UNQUOTE(JSON_EXTRACT(result,'$.root'))=?)",
        [row.cvId, id, stored.root ?? id],
      );
      return json({ deleted: true });
    });
  });
}

export function saveDraft(req: Request) {
  return safe(async () => {
    const input = draftSchema.parse(await boundedBody(req));
    return tx(async (s) => {
      const session = await owner(s, true);
      if (!session) throw new Problem(401, "Sesi berakhir.");
      const { stored } = await owned(s, input.id, session.id);
      const previous = output(input.id, stored);
      requireCurrent(stored);
      if (input.revision !== stored.revision) throw stale();
      if (
        new Set(input.choices.map((c) => c.block)).size !==
          input.choices.length ||
        input.choices.some(
          (c) =>
            !previous.assessment.suggestions.some((s) => s.block === c.block),
        )
      )
        throw stale();
      const next = {
        ...stored,
        choices: input.choices,
        confirmed: input.confirmed,
        revision: stored.revision + 1,
      };
      await s.run("UPDATE cv_reviews SET result=? WHERE id=?", [
        JSON.stringify(next),
        input.id,
      ]);
      return json({ revision: next.revision });
    });
  });
}
export function downloadExport(req: Request) {
  return safe(async () => {
    const input = draftSchema.parse(await boundedBody(req));
    const bytes = await tx(async (s) => {
      const session = await owner(s, true);
      if (!session) throw new Problem(401, "Sesi berakhir.");
      const { stored } = await owned(s, input.id, session.id);
      requireCurrent(stored);
      if (stored.revision !== input.revision) throw stale();
      const result = output(input.id, stored);
      try {
        return await exportCv(
          result.assessment,
          input.choices,
          input.confirmed,
        );
      } catch {
        throw new Problem(
          422,
          "Tinjau seluruh bagian dan keputusan sebelum ekspor.",
        );
      }
    });
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...privateHeaders,
        "Content-Type": DOCX,
        "Content-Disposition": 'attachment; filename="CV-revisi.docx"',
      },
    });
  });
}
