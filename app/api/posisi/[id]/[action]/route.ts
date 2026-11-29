import { permitted } from "@/lib/rate";
import { randomUUID } from "node:crypto";
import { jobs, owner, tx, sameSite, metric } from "@/lib/server";
import { filters, query } from "@/lib/filters";
import { eligibility, matches } from "@/lib/domain";
import { z } from "zod";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; action: string }> },
) {
  if (!sameSite(req))
    return new Response("Asal permintaan ditolak.", { status: 403 });
  const { id, action } = await params;
  if (action === "laporan" && !permitted("laporan", 60))
    return new Response("Tunggu sebentar sebelum mencoba lagi.", {
      status: 429,
    });
  try {
    return await tx(async (s) => {
      await s.rows("SELECT id FROM jobs WHERE id=? FOR UPDATE", [id]);
      const j = (await jobs(s)).find(
        (x) => x.id === id && x.status !== "draft",
      );
      if (!j) return new Response("Posisi tidak tersedia.", { status: 404 });
      const url = new URL("/lowongan/" + id, process.env.BETTER_AUTH_URL);
      if (action === "lamar") {
        const p = (await owner(s, true))?.profile ?? {};
        const f = filters(Object.fromEntries(new URL(req.url).searchParams));
        const reason = eligibility(j, p) || !matches(j, p, f);
        if (reason) url.search = query(f);
        if (!reason) {
          await metric("kanal", s);
          url.pathname = "/kanal-demo/" + id;
        }
        return Response.redirect(url, 303);
      }
      if (action !== "laporan") return new Response(null, { status: 404 });
      const data = await req.formData(),
        key = z.uuid().parse(data.get("key")),
        category = z
          .enum([
            "Tautan rusak",
            "Posisi sudah ditutup",
            "Syarat keliru",
            "Permintaan biaya",
          ])
          .parse(data.get("category"));
      await s.run(
        "INSERT INTO reports VALUES (?,?,?,?,'open',UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE id=id",
        [randomUUID(), id, key, category],
      );
      const [r] = await s.rows(
        "SELECT id FROM reports WHERE jobId=? AND requestKey=?",
        [id, key],
      );
      url.searchParams.set("terima", r.id);
      return Response.redirect(url, 303);
    });
  } catch (e) {
    return new Response(
      e instanceof z.ZodError
        ? "Periksa kategori dan formulir."
        : "Pemeriksaan gagal. Kembali dan pilih Coba lagi.",
      { status: e instanceof z.ZodError ? 400 : 503 },
    );
  }
}
