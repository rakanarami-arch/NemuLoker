import { placements } from "@/lib/placements";
import type { Job } from "@/lib/domain";
const time = (n: number) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, "0")).join(":");
export default function Terms({ j }: { j: Job }) {
  return (
    <>
      <label>
        Tugas posisi
        <textarea
          name="tasks"
          defaultValue={j.tasks}
          required
          minLength={8}
          maxLength={2000}
        />
      </label>
      <div className="grid">
        <label>
          Usia minimum
          <input
            name="min"
            type="number"
            defaultValue={j.min}
            min={15}
            max={100}
            required
          />
        </label>
        <label>
          Usia maksimum (opsional)
          <input
            name="max"
            type="number"
            defaultValue={j.max ?? ""}
            min={15}
            max={100}
          />
        </label>
        <label>
          Imbalan dalam rupiah
          <input
            type="number"
            name="amount"
            min={0}
            max={1e9}
            defaultValue={j.amount ?? ""}
          />
        </label>
        <label>
          Periode pembayaran
          <select name="unit" defaultValue={j.unit}>
            {["sif", "jam", "hari", "bulan"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Jenis peluang
          <select name="kind" defaultValue={j.kind}>
            <option>Magang</option>
            <option>Paruh waktu</option>
          </select>
        </label>
        <label>
          Pengalaman
          <select name="experience" defaultValue={j.experience ?? ""}>
            <option value="">Belum dicantumkan</option>
            <option>Tanpa pengalaman</option>
            <option>Perlu pengalaman</option>
          </select>
        </label>
      </div>
      <label>
        Sif mingguan (WIB)
        <textarea
          name="shifts"
          maxLength={2000}
          defaultValue={j.shifts
            .map((o) =>
              o
                .map((s) => s.day + 1 + " " + time(s.start) + "-" + time(s.end))
                .join("; "),
            )
            .join("\n")}
          placeholder="6 09:00-12:00…"
        />
      </label>
      <label>
        Penempatan demo
        <select
          name="placement"
          defaultValue={Math.max(
            0,
            placements.findIndex((s) => s.address === j.address),
          )}
        >
          {placements.map((s, i) => (
            <option key={s.address} value={i}>
              {s.address}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" name="locationChecked" />
        Saya telah memeriksa cabang, alamat, dan titik penempatan
      </label>
      <label>
        Tenggat pada akhir hari WIB (opsional)
        <input
          name="deadline"
          type="date"
          defaultValue={
            j.deadline
              ? new Date(Date.parse(j.deadline) + 7 * 3600000)
                  .toISOString()
                  .slice(0, 10)
              : ""
          }
        />
      </label>
      <small>
        1 = Senin, 7 = Minggu. Pisahkan sif wajib dengan titik koma. Gunakan
        baris baru untuk pilihan alternatif.
      </small>
      <label>
        <input
          name="portfolioRequired"
          type="checkbox"
          defaultChecked={j.portfolioRequired}
        />
        Portofolio diperlukan untuk posisi ini
      </label>
    </>
  );
}
