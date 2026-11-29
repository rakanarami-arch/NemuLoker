import ActionForm from "@/components/ActionForm";
import Terms from "@/components/Terms";
import { admin, db, jobs } from "@/lib/server";
import Login from "@/components/AdminLogin";
import Logout from "@/components/Logout";
import EmployerVerification from "@/components/EmployerVerification";
import { employerState } from "@/runtime/employer-state.mjs";
export const dynamic = "force-dynamic";
const reason = (
  <label>
    Alasan dan rujukan pemeriksaan
    <input name="reason" required minLength={4} maxLength={191} />
  </label>
);
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ tersimpan?: string; dicabut?: string }>;
}) {
  const actor = await admin().catch(() => null);
  if (!actor)
    return (
      <>
        <div className="auth-card" style={{margin:"30px auto"}}><h1>Ruang admin</h1>
        <Login /></div>
      </>
    );
  const all = await jobs(),
    s = await db(),
    queue = await s.rows(
      "SELECT * FROM reports WHERE status='open' ORDER BY createdAt",
    ),
    history = await s.rows(
      "SELECT reason,newStatus,createdAt FROM audit_events ORDER BY createdAt DESC LIMIT 10",
    );
  const employerIds=await s.rows("SELECT id FROM employers ORDER BY name,id");
  const employers=(await Promise.all(employerIds.map(row=>employerState(s,row.id)))).filter(row=>row!==null);
  const verificationHistory=await s.rows("SELECT e.name,v.verified,v.evidence,v.decidedAt FROM employer_verifications v JOIN employers e ON e.id=v.employerId ORDER BY v.decidedAt DESC,v.id DESC LIMIT 10");
  const params=await searchParams;
  return (
    <>
      <div className="sectionhead">
        <h1>Ruang kurasi</h1>
        <Logout />
      </div>
      {params.tersimpan && (
        <p role="status">Perubahan dan audit tersimpan.</p>
      )}
      {params.dicabut&&<p role="status">Verifikasi pemberi kerja dicabut. Seluruh lowongan terbitnya telah ditahan dan riwayat pemeriksaan tersimpan.</p>}
      <EmployerVerification employers={employers}/>
      <section>
        <h2>Antrean laporan ({queue.length})</h2>
        {!queue.length && <p>Semua laporan sudah ditangani.</p>}
        {queue.map((r) => {
          const j = all.find((x) => x.id === r.jobId);
          return (
            j && (
              <ActionForm className="panel" key={r.id} action="/api/admin">
                <b>
                  {r.category} · {j.title}
                </b>
                {[
                  ["id", j.id],
                  ["action", "report"],
                  ["version", j.version],
                  ["reportId", r.id],
                ].map(([k, v]) => (
                  <input key={k} type="hidden" name={String(k)} value={v} />
                ))}
                {reason}
                <button>Selesaikan laporan</button>
              </ActionForm>
            )
          );
        })}
      </section>
      <details className="panel">
        <summary>Buat draf untuk Ruang Baca Reka</summary>
        <ActionForm action="/api/admin">
          <input type="hidden" name="action" value="create" />
          <label>
            Nama posisi
            <input name="title" required maxLength={160} />
          </label>
          <label>
            Tugas sehari-hari
            <textarea name="tasks" required minLength={8} />
          </label>
          {reason}
          <button>Simpan draf</button>
        </ActionForm>
      </details>
      <h2>Posisi dalam katalog</h2>
      {all.map((j) => (
        <details key={j.id} className="panel">
          <summary>
            {j.title} · {j.status} · v{j.version}
          </summary>
          <p>
            {j.company} · {j.tasks}
          </p>
          <p>Alamat tujuan demo: /kanal-demo/{j.id}</p>
          <ActionForm action="/api/admin">
            <input type="hidden" name="action" value="review" />
            <input type="hidden" name="version" value={j.version} />
            <input type="hidden" name="id" value={j.id} />
            <Terms j={j} />
            <label>
              Keputusan
              <select name="status" defaultValue="review">
                <option value="review">Tinjau</option>
                <option value="published">Terbitkan / periksa ulang</option>
                <option value="held">Tahan</option>
                <option value="closed">Tutup</option>
              </select>
            </label>
            {[
              ["identity", "Identitas pemberi kerja telah diperiksa"],
              ["channel", "Kanal simulasi khusus posisi telah diperiksa"],
              ["light", "Seluruh syarat pekerjaan ringan pilot telah ditinjau"],
              ["students", "Menerima siswa aktif"],
              ["diploma", "Wajib ijazah SMA/SMK"],
            ].map(([k, v]) => (
              <label key={k}>
                <span>
                  <input
                    type="checkbox"
                    name={k}
                    defaultChecked={
                      k === "diploma"
                        ? j.diploma
                        : k === "students"
                          ? !!j.students
                          : k === "light"
                            ? j.light
                            : false
                    }
                  />{" "}
                  {v}
                </span>
              </label>
            ))}
            {reason}
            <button>Simpan keputusan</button>
          </ActionForm>
        </details>
      ))}
      <h2>Riwayat verifikasi pemberi kerja</h2>
      {!verificationHistory.length&&<p>Belum ada riwayat pemeriksaan pemberi kerja.</p>}
      {verificationHistory.map((row,i)=><p key={i}>{row.name} · {row.verified?"Diverifikasi":"Verifikasi dicabut"} · {new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}).format(new Date(row.decidedAt))} WIB<br/>{row.evidence}</p>)}
      <h2>Audit terbaru</h2>
      {history.map((r, i) => (
        <p key={i}>
          {r.newStatus} · {r.reason}
        </p>
      ))}
    </>
  );
}
