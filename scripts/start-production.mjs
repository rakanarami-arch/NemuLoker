import { spawn } from "node:child_process";
import { productionConfig } from "./production-config.mjs";

try {
  const config = productionConfig();
  if (config.public && !config.mailReady) console.warn("Email akun belum aktif. Mode guest tetap tersedia; konfigurasi email sebelum demo daftar akun.");
  if (!config.aiEnabled) console.warn("AI dinonaktifkan. Katalog, template, profil, dan lamaran tetap tersedia.");
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", String(config.port)], { stdio: "inherit", windowsHide: true });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
  child.once("error", () => { console.error("Server Next.js tidak dapat dijalankan. Periksa instalasi dan build."); process.exitCode = 1; });
  child.once("exit", code => { process.exitCode = code ?? 1; });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
