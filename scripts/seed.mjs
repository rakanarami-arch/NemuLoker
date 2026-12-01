import { db, transaction, disconnect } from "../runtime/database.mjs";
import {
  recordEmployer,
  recordTerms,
  recordPlacement,
} from "../runtime/catalog.mjs";
const roles = [
  "Asisten katalog buku",
  "Admin pesanan",
  "Kru rak bacaan",
  "Asisten studio cetak",
  "Pendamping lokakarya",
  "Asisten kemasan",
  "Petugas arsip",
  "Asisten layanan",
];
const names = [
  "Ruang Baca Reka",
  "Kertas Pagi",
  "Studio Lipat",
  "Bengkel Aksara",
];
try {
  await transaction(async (s) => {
    for (let i = 0; i < names.length; i++) {
      const created = await s.run(
        "INSERT IGNORE INTO employers VALUES (?,?,1,UTC_TIMESTAMP(3),?)",
        ["demo-e" + i, names[i], "Identitas fiktif untuk simulasi."],
      );
      if (created)
        await recordEmployer(s, "demo-e" + i, "seed", "Identitas rekaan.");
    }
    for (let i = 0; i < 20; i++) {
      const graduate = i % 5 === 1,
        out = i % 5 === 3,
        slot = i % 6 === 4 ? [] : [[{ day: 5, start: 540, end: 720 }]];
      const details = {
        channel: true,
        light: i % 4 !== 3,
        students: !graduate,
        diploma: graduate,
        min: i % 4 === 3 ? 18 : 15,
        max: null,
        amount: i % 6 === 3 ? null : i % 6 === 5 ? 0 : 75000,
        unit: "sif",
        experience: i % 5 === 3 ? null : "Tanpa pengalaman",
        field: "Layanan",
        kind: i % 3 === 2 ? "Magang" : "Paruh waktu",
        city: out ? "Kota Cimahi" : "Kota Bandung",
        address: out
          ? "Area demo Cimahi Tengah"
          : "Area demo " + (i % 2 ? "Bandung Wetan" : "Alun-Alun Bandung"),
        lat: out ? null : i % 2 ? -6.9097 : -6.9175,
        lng: out ? null : i % 2 ? 107.6098 : 107.6093,
        confirmed: !out,
        tasks:
          "Memeriksa daftar barang, merekap data di lembar kerja, dan menyusun laporan untuk tim.",
        shifts: slot,
        complete: !!slot.length,
        portfolioRequired: false,
      };
      const id = "demo-" + String(i + 1).padStart(2, "0");
      const created = await s.run(
        "INSERT IGNORE INTO jobs VALUES (?,?,?,?,1,UTC_TIMESTAMP(3),NULL,?)",
        [
          "demo-" + String(i + 1).padStart(2, "0"),
          "demo-e" + (i % 4),
          roles[i % 8] + (i >= 8 ? " · Unit " + (1 + Math.floor(i / 8)) : ""),
          i === 19 ? "closed" : "published",
          JSON.stringify(details),
        ],
      );
      if (created) {
        await recordTerms(
          s,
          id,
          1,
          details,
          "seed",
          "Kurasi rekaan untuk demo.",
        );
        await recordPlacement(s, id, details);
      }
    }
  }, { maxWait: 20000, timeout: 60000 });
  console.log(
    "Posisi demo:",
    Number(
      (await db.rows("SELECT COUNT(*) n FROM jobs WHERE id LIKE 'demo-%'"))[0]
        .n,
    ),
  );
} finally {
  await disconnect();
}
