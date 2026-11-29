import "./style.css";
import AppShell from "@/components/AppShell";
import { owner,applicant } from "@/lib/server";
import LibraryProvider from "@/components/LibraryProvider";
// Profile/session data is resolved per request; image builds must not query MariaDB.
export const dynamic = "force-dynamic";
export const metadata = {
  title: "NemuLoker · Lowongan pertama",
  description:
    "Cari pekerjaan pertama sesuai usia, pendidikan, dan waktu luangmu.",
};
export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await owner().catch(() => null);
  const account=await applicant().catch(()=>null);
  return (
    <html lang="id">
      <body>
        <LibraryProvider><AppShell first={session?.profile.first ?? ""} accountName={account?.user.name??null}>{children}</AppShell></LibraryProvider>
      </body>
    </html>
  );
}
