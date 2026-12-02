import { spawn } from "node:child_process";
import { productionConfig } from "./production-config.mjs";

// Free Render services have no pre-deploy command. Migrate before opening PORT.
let active;
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stopping = true;
    active?.kill(signal);
    process.exitCode = signal === "SIGINT" ? 130 : 143;
  });
}
async function run(file) {
  return new Promise((resolve, reject) => {
    active = spawn(process.execPath, [file], { stdio: "inherit", windowsHide: true });
    active.once("error", () => reject(Error("Proses deployment Render tidak dapat dijalankan.")));
    active.once("exit", code => {
      active = undefined;
      resolve(code ?? 1);
    });
  });
}
try {
  if (!process.env.BETTER_AUTH_URL && process.env.RENDER === "true" && process.env.RENDER_EXTERNAL_URL)
    process.env.BETTER_AUTH_URL=process.env.RENDER_EXTERNAL_URL;
  productionConfig();
  const prepared = await run("scripts/deploy-prepare.mjs");
  if (!stopping) {
    if (prepared !== 0) throw Error("Migrasi/persiapan database gagal; server tidak dijalankan.");
    process.exitCode = await run("scripts/start-production.mjs");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
