import { placements } from "@/lib/placements";
import { readTerms, lightShifts } from "@/lib/curation-input";
import { z } from "zod";
import { admin, sameSite, tx } from "@/lib/server";
import { curate, Conflict } from "@/runtime/curation.mjs";
export async function POST(req: Request) {
  if (!sameSite(req)) return new Response(null, { status: 403 });
  try {
    const actor = await admin();
    if (!actor)
      return new Response("Masuk sebagai kurator dengan faktor kedua.", {
        status: 403,
      });
    const f = await req.formData(),
      str = (k: string) => String(f.get(k) ?? "");
    const action = z.enum(["create", "review", "report", "revoke-employer"]).parse(str("action"));
    const terms = action === "review" ? readTerms(f) : null;
    if (
      terms &&
      f.has("light") &&
      str("status") === "published" &&
      !lightShifts(terms.shifts)
    )
      return new Response(
        "Pekerjaan ringan membutuhkan sif yang dikonfirmasi pada siang hari, maksimal tiga jam per hari.",
        { status: 400 },
      );
    const change = {
      terms,
      placement:
        action === "review"
          ? placements[
              z.coerce
                .number()
                .int()
                .min(0)
                .max(placements.length - 1)
                .parse(str("placement"))
            ]
          : null,
      locationChecked: f.has("locationChecked"),
      deadline: str("deadline")
        ? new Date(z.iso.date().parse(str("deadline")) + "T23:59:59.999+07:00")
        : null,
      action,
      reason: z.string().trim().min(4).max(191).parse(str("reason")),
      id: action==="revoke-employer"?z.string().trim().min(1).max(191).parse(str("id")):str("id"),
      employerRevision: action==="revoke-employer"?z.string().regex(/^[a-f0-9]{64}$/).parse(str("employerRevision")):undefined,
      confirmRevocation: action==="revoke-employer"?z.literal("yes").parse(str("confirmRevocation"))==="yes":false,
      title:
        action === "create"
          ? z.string().trim().min(3).max(160).parse(str("title"))
          : "",
      tasks:
        action === "create"
          ? z.string().trim().min(8).max(2000).parse(str("tasks"))
          : "",
      status:
        action === "review"
          ? z
              .enum(["published", "held", "closed", "review"])
              .parse(str("status"))
          : "",
      version: Number(f.get("version")),
      reportId: str("reportId"),
      identity: f.has("identity"),
      channel: f.has("channel"),
      light: f.has("light"),
      diploma: f.has("diploma"),
      students: f.has("students"),
    };
    await tx(async (s) => {
      const [u] = await s.rows(
        "SELECT role,twoFactorEnabled FROM user WHERE id=? FOR UPDATE",
        [actor],
      );
      if (u?.role !== "curator" || !u.twoFactorEnabled)
        throw new Conflict("Akses kurator telah berubah.");
      return curate(s, actor, change);
    });
    return Response.redirect(
      new URL(action==="revoke-employer"?"/admin?dicabut=1":"/admin?tersimpan=1", process.env.BETTER_AUTH_URL),
      303,
    );
  } catch (e) {
    return new Response(
      e instanceof Conflict
        ? e.message
        : e instanceof z.ZodError
          ? "Periksa isian dan alasan keputusan."
          : "Layanan kurasi belum tersedia.",
      {
        status:
          e instanceof Conflict ? 409 : e instanceof z.ZodError ? 400 : 503,
      },
    );
  }
}
