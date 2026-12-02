import { spawn } from "node:child_process";
import { migrationDatabaseUrl } from "../runtime/database-config.mjs";

const action = process.argv[2] || "deploy";
if (!["deploy", "status", "push"].includes(action)) throw Error("Hanya migrate deploy/status atau db push yang diizinkan.");
const url = migrationDatabaseUrl();
// The backup/baseline utilities retain their separate localhost-only restrictions.
const child = spawn(process.execPath, ["node_modules/prisma/build/index.js", ...(action === "push" ? ["db", "push"] : ["migrate", action])], {
  env: { ...process.env, DATABASE_URL: url, JITI_FS_CACHE: "0", CHECKPOINT_DISABLE: "1", PRISMA_HIDE_UPDATE_MESSAGE: "1" }, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { output = (output + chunk.toString()).slice(-64000); });
child.once("error", () => { console.error("Prisma tidak dapat dijalankan."); process.exitCode = 1; });
child.once("exit", code => {
  console.log(output.replaceAll(url, "[DATABASE_URL]").replace(/mysql:\/\/[^\s"']+/g, "[DATABASE_URL]"));
  process.exitCode = code ?? 1;
});
