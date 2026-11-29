import {
  Job,
  Profile,
  pay,
  shiftText,
  schedule,
  scheduleReason,
} from "@/lib/domain";
import Icon from "./Icon";
import { SaveButton } from "./JobLibrary";
export function Facts({ j, p }: { j: Job; p: Profile }) {
  return (
    <>
      <span className="badge">
        {j.verified
          ? "Pemberi kerja terverifikasi"
          : "Identitas belum terverifikasi"}
      </span>
      <dl>
        {[
          ["Imbalan", pay(j)],
          ["Sif", shiftText(j) + (j.shifts.length ? " WIB" : "")],
          ["Waktu luang", schedule(j, p.slots)],
          [
            "Usia",
            [j.min, j.max].filter((x) => x !== null).join("–") +
              (j.max ? " tahun" : " tahun ke atas"),
          ],
          [
            "Pendidikan",
            j.diploma
              ? "Wajib lulus SMA/SMK"
              : j.students
                ? "Menerima siswa aktif"
                : j.students === false
                  ? "Tidak menerima siswa aktif"
                  : "Penerimaan siswa belum dikonfirmasi",
          ],
          ["Pengalaman", j.experience ?? "Belum dicantumkan"],
        ].map(([k, v]) => (
          <div key={k} style={{ display: "contents" }}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p>{scheduleReason(j, p.slots)}</p>
      {!p.slots?.length && (
        <a href={"/profil?asal=" + encodeURIComponent("/lowongan/" + j.id)}>
          Isi waktu luang
        </a>
      )}
      {j.verified && (
        <small>
          Identitas pemberi kerja dan kanal posisi diperiksa pada{" "}
          {new Date(j.reviewedAt).toLocaleDateString("id-ID", {
            timeZone: "Asia/Jakarta",
          })}
          . Katalog demo menggunakan konfirmasi rekaan.
        </small>
      )}
    </>
  );
}
export default function JobCard({
  j,
  p,
  query = "",
}: {
  j: Job;
  p: Profile;
  query?: string;
}) {
  return (
    <article className="job-card">
      <div className="job-card-header"><span className={"company-avatar tone-" + (j.id.charCodeAt(j.id.length - 1) % 4)}>{j.company.slice(0, 1)}</span><div className="job-heading"><p className="job-company">{j.company}</p><h2><a href={"/lowongan/" + j.id + query}>{j.title}</a></h2><p className="job-location"><Icon name="pin" size={15}/>{j.city}</p></div><SaveButton id={j.id}/></div>
      <div className="chips"><span className="chip">{j.kind}</span><span className="chip">{j.experience ?? "Pengalaman belum dicantumkan"}</span><span className="chip">{j.diploma ? "Wajib lulus SMA/SMK" : j.students ? "Menerima siswa aktif" : "Periksa syarat pendidikan"}</span></div>
      <div className="job-facts"><strong>{schedule(j,p.slots)}</strong><p>{shiftText(j)}{j.shifts.length ? " WIB" : ""}</p><span>Usia {j.min}{j.max ? "–" + j.max : "+"} tahun</span></div>
      <div className="job-card-pay"><strong>{pay(j)}</strong><small>{j.verified ? "Pemberi kerja terverifikasi" : "Periksa verifikasi"}</small></div>
      <details className="job-card-details"><summary>Rincian syarat & jadwal</summary><Facts j={j} p={p}/></details>
    </article>
  );
}
