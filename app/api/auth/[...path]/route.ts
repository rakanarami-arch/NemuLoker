import { runtime as load, sameSite } from "@/lib/server";
const allowed = new Set([
  "sign-in/email",
  "get-session",
  "two-factor/enable",
  "two-factor/verify-totp",
  "two-factor/verify-backup-code",
  "sign-out",
]);
async function handle(req: Request) {
  if (!allowed.has(new URL(req.url).pathname.replace("/api/auth/", "")))
    return new Response(null, { status: 404 });
  if (req.method === "POST" && !sameSite(req))
    return new Response(null, { status: 403 });
  try {
    const { auth } = await load("auth");
    const response: Response = await auth.handler(req);
    if (
      req.method === "POST" &&
      req.url.endsWith("/two-factor/verify-backup-code") &&
      response.ok
    ) {
      const nextHeaders = new Headers(req.headers);
      const issued = response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0]);
      nextHeaders.set("cookie", issued.join("; "));
      const recovered = await auth.api.getSession({ headers: nextHeaders });
      if (!recovered) throw new Error("Recovery session unavailable");
      await (
        await load("database")
      ).prisma.session.deleteMany({
        where: {
          userId: recovered.user.id,
          token: { not: recovered.session.token },
        },
      });
    }
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return Response.json(
      { message: "Layanan autentikasi belum tersedia." },
      { status: 503 },
    );
  }
}
export { handle as POST, handle as GET };
