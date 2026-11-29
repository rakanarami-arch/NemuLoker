import { spawn } from "node:child_process";
import { once } from "node:events";
import { productionConfig } from "./production-config.mjs";

productionConfig();
async function run(file) {
  const child = spawn(process.execPath, [file], { stdio: "inherit", windowsHide: true });
  const [code] = await once(child, "exit");
  if (code !== 0) throw Error("Persiapan database gagal; deployment dihentikan.");
}
await run("scripts/deploy-migrate.mjs");
if (process.env.NEMU_SEED_DEMO === "1") {
  const { db, disconnect } = await import("../runtime/database.mjs");
  let empty;
  try { const [row] = await db.rows("SELECT COUNT(*) AS n FROM jobs"); empty = Number(row.n) === 0; }
  finally { await disconnect(); }
  if (empty) await run("scripts/seed.mjs");
  else console.log("Katalog sudah berisi data; seed otomatis dilewati agar keputusan kurator tetap terjaga.");
} else console.log("Seed demo tidak dijalankan. Aktifkan NEMU_SEED_DEMO=1 hanya untuk katalog fiktif lomba.");
