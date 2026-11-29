export type Slot = { day: number; start: number; end: number };
export type Profile = {
  first?: string;
  last?: string;
  phone?: string;
  email?: string;
  birth?: string;
  age?: number;
  education?: string;
  level?: string;
  interests?: string;
  slots?: Slot[];
};
export type Job = {
  id: string;
  title: string;
  company: string;
  status: string;
  version: number;
  verified: boolean;
  channel: boolean;
  light: boolean;
  students: boolean | null;
  diploma: boolean;
  min: number;
  max: number | null;
  amount: number | null;
  unit: string;
  experience: string | null;
  field: string;
  kind: string;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  confirmed: boolean;
  tasks: string;
  shifts: Slot[][];
  complete: boolean;
  reviewedAt: string;
  deadline: string | null;
  portfolioRequired: boolean;
};
export function ageOf(p: Profile, now = new Date()) {
  if (!p.birth) return p.age;
  const today = new Date(now.getTime() + 7 * 3600000)
    .toISOString()
    .slice(0, 10);
  return (
    Number(today.slice(0, 4)) -
    Number(p.birth.slice(0, 4)) -
    Number(today.slice(5) < p.birth.slice(5))
  );
}
export function publication(j: Job, now = new Date()) {
  if (j.status !== "published")
    return j.status === "closed"
      ? "Posisi sudah ditutup."
      : "Posisi sedang ditinjau.";
  if (!j.verified || !j.channel)
    return "Identitas atau kanal belum terverifikasi.";
  if (
    j.deadline
      ? Date.parse(j.deadline) <= +now
      : +now - Date.parse(j.reviewedAt) >= 7 * 86400000
  )
    return "Masa tayang berakhir. Menunggu pemeriksaan ulang.";
  return "";
}
export function eligibility(j: Job, p: Profile, now = new Date()) {
  const status = publication(j, now);
  if (status) return status;
  const age = ageOf(p, now);
  if (age === undefined || !p.education || (p.education === "lain" && !p.level))
    return "Lengkapi usia dan pendidikan di Profil saya.";
  if (age < 15)
    return "Jalur kerja pilot dimulai pada usia 15 tahun. Kamu dapat menyiapkan CV.";
  if (age < j.min || (j.max !== null && age > j.max))
    return "Usia di luar syarat posisi.";
  if (age < 18 && !j.light)
    return "Pekerjaan ringan untuk usia 15–17 belum dikonfirmasi.";
  if (p.education === "siswa" && (j.students !== true || j.diploma))
    return j.diploma
      ? "Wajib sudah lulus SMA/SMK."
      : "Penerimaan siswa aktif belum dikonfirmasi.";
  if (
    (p.education === "siswa" || age < 18) &&
    (!j.complete || !j.shifts.length)
  )
    return "Sif untuk pelajar belum dikonfirmasi.";
  if (
    j.diploma &&
    p.education !== "lulusan" &&
    !["SMA/SMK", "Diploma/Sarjana"].includes(p.level ?? "")
  )
    return "Wajib sudah lulus SMA/SMK.";
  return "";
}
function pieces(s: Slot) {
  const a = s.day * 1440 + s.start,
    b = s.day * 1440 + s.end + (s.end < s.start ? 1440 : 0);
  return b > 10080
    ? [
        [a, 10080],
        [0, b - 10080],
      ]
    : [[a, b]];
}
export function schedule(
  j: Pick<Job, "shifts" | "complete">,
  slots: Slot[] = [],
) {
  if (!slots.length || !j.shifts.length) return "Perlu konfirmasi";
  const spans: number[][] = [];
  for (const [a, b] of slots.flatMap(pieces).sort((x, y) => x[0] - y[0])) {
    const last = spans.at(-1);
    if (last && last[1] >= a) last[1] = Math.max(last[1], b);
    else spans.push([a, b]);
  }
  if (
    j.shifts.some(
      (option) =>
        option.length &&
        option.every((s) =>
          pieces(s).every(([a, b]) =>
            spans.some(([lo, hi]) => lo <= a && hi >= b),
          ),
        ),
    )
  )
    return "Jadwal cocok";
  return j.complete && j.shifts.every(option => option.length > 0) ? "Bentrok" : "Perlu konfirmasi";
}
export type Filters = Record<string, string | undefined>;
export function scheduleReason(
  j: Pick<Job, "shifts" | "complete">,
  slots: Slot[] = [],
) {
  if (!slots.length)
    return "Isi waktu luang untuk memeriksa seluruh rentang sif.";
  if (!j.shifts.length) return "Pemberi kerja belum mencantumkan rentang sif.";
  const result = schedule(j, slots);
  if (result === "Jadwal cocok") {
    const option = j.shifts.find(
      (o) =>
        schedule({ shifts: [o], complete: true }, slots) === "Jadwal cocok",
    )!;
    return (
      "Seluruh sif wajib tercakup pada " +
      option
        .map(
          (s) =>
            days[s.day] +
            " " +
            clock(s.start) +
            "–" +
            clock(s.end) +
            (s.end < s.start ? " keesokan hari" : ""),
        )
        .join(" dan ") +
      " WIB."
    );
  }
  if (result === "Perlu konfirmasi")
    return "Pilihan sif belum lengkap. Konfirmasikan sif yang tersedia melalui kanal posisi.";
  const uncovered = j.shifts
    .flat()
    .find(
      (s) =>
        schedule({ shifts: [[s]], complete: true }, slots) !== "Jadwal cocok",
    )!;
  return (
    "Waktu luang belum mencakup " +
    days[uncovered.day] +
    " " +
    clock(uncovered.start) +
    "–" +
    clock(uncovered.end) +
    " WIB. Periksa pilihan sif pada rincian."
  );
}
export function matches(j: Job, p: Profile, f: Filters) {
  return (
    (!f.q ||
      (j.title + " " + j.company)
        .toLocaleLowerCase("id")
        .includes(f.q.toLocaleLowerCase("id"))) &&
    (!f.kota || j.city === f.kota) &&
    (!f.jenis || j.kind === f.jenis) &&
    (!f.pemula || j.experience === "Tanpa pengalaman") &&
    (!f.cocok || schedule(j, p.slots) === "Jadwal cocok")
  );
}
export const days = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];
export const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  "." +
  String(m % 60).padStart(2, "0");
export function shiftText(j: Job) {
  return (
    j.shifts
      .map((o) =>
        o
          .map((s) => days[s.day] + " " + clock(s.start) + "–" + clock(s.end))
          .join(" dan "),
      )
      .join(" atau ") || "Jadwal belum dicantumkan"
  );
}
export function pay(j: Job) {
  return j.amount === null
    ? "Belum dicantumkan"
    : j.amount === 0
      ? "Tanpa uang saku"
      : "Rp" + new Intl.NumberFormat("id-ID").format(j.amount) + " / " + j.unit;
}
