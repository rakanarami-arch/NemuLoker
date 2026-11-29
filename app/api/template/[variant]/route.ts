import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { metric } from "@/lib/server";
import { DOCX } from "@/lib/cv-files";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ variant: string }> },
) {
  const { variant } = await params;
  if (!["siswa-aktif", "lulusan-baru"].includes(variant))
    return new Response(null, { status: 404 });
  const bytes = await readFile(
    join(process.cwd(), "public", "templates", variant + ".docx"),
  );
  await metric("template/" + variant).catch(() => {});
  return new Response(bytes, {
    headers: {
      "Content-Type": DOCX,
      "Content-Disposition": 'attachment; filename="' + variant + '.docx"',
    },
  });
}
