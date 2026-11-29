import { access } from "node:fs/promises";
import { spawn } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { ensureLocalDatabase } from "./ensure-local-db.mjs";

process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), ".."));
process.loadEnvFile(".env");
await ensureLocalDatabase();
const url = process.env.BETTER_AUTH_URL || "http://127.0.0.1:3000";
let response;
try {
  response = await fetch(url, {signal:AbortSignal.timeout(5000)});
} catch {}
if (response) {
  if (!response.ok || !(await response.text()).includes("Temukan kerja pertamamu"))
    throw Error("Aplikasi pada alamat ini belum siap. Periksa terminal server.");
  console.log("NemuLoker aktif di " + url);
} else {
  await access(".next/BUILD_ID").catch(() => {
    throw Error("Jalankan npm.cmd run build terlebih dahulu.");
  });
  const address = new URL(url);
  const child = spawn(process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", address.hostname, "-p", address.port || "3000"],
    {stdio:"inherit",windowsHide:true});
  process.exitCode = Number((await once(child,"exit"))[0] ?? 1);
}
