import { readFile, access } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createConnection } from "node:net";
import { resolve } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

async function listening(port) {
  return new Promise(resolve => {
    const socket = createConnection({ host: "127.0.0.1", port });
    socket.setTimeout(1000);
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
    socket.once("timeout", () => { socket.destroy(); resolve(false); });
  });
}

export async function ensureLocalDatabase() {
  const url = new URL(process.env.DATABASE_URL);
  // Only the database instance created inside this checkout is managed here.
  if (!["localhost", "127.0.0.1"].includes(url.hostname) ||
      url.port !== "33327" || url.pathname !== "/nemutest") return;
  if (await listening(33327)) return;
  const config = resolve(".local/maria/my.ini");
  const text = await readFile(config, "utf8");
  const dataDir = /^datadir=(.+)$/mi.exec(text)?.[1].trim();
  if (!dataDir || resolve(dataDir).toLowerCase() !== resolve(".local/maria").toLowerCase())
    throw Error("Lokasi database uji belum sesuai dengan proyek.");
  const daemon = resolve(process.env.ProgramFiles, "MariaDB 12.2/bin/mariadbd.exe");
  await access(daemon);
  const child = spawn(daemon, ["--defaults-file=" + config, "--bind-address=127.0.0.1"],
    { windowsHide: true, detached: true, stdio: "ignore" });
  await once(child, "spawn");
  child.unref();
  for (let i = 0; i < 30 && !(await listening(33327)); i++) await delay(500);
  if (!(await listening(33327)))
    throw Error("MariaDB proyek belum siap di port 33327. Periksa log pada .local/maria.");
  console.log("MariaDB lokal proyek siap.");
}

if (process.argv[1] && resolve(process.argv[1]) === resolve("scripts/ensure-local-db.mjs"))
  await ensureLocalDatabase();
