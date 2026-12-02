import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { productionConfig } from "./production-config.mjs";

const productionKeys = [
  "NODE_ENV", "DATABASE_URL", "DATABASE_TLS", "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL", "NEMU_AI_ENABLED", "NEMU_MAIL_MODE", "NEMU_SEED_DEMO", "OLLAMA_NO_CLOUD",
];
const scope = "rakanarami-archs-projects";

export function validateDeployment(env, project) {
  for (const key of productionKeys) {
    if (!env[key] || /[\r\n]/.test(env[key])) throw Error(`Isi ${key} dalam .env.vercel-production dengan satu baris.`);
  }
  productionConfig(env);
  if (env.CRON_SECRET && (env.CRON_SECRET.length < 32 || /[\r\n]/.test(env.CRON_SECRET)))
    throw Error("CRON_SECRET harus acak minimal 32 karakter dalam satu baris.");
  if (env.NODE_ENV !== "production" || env.DATABASE_TLS !== "1")
    throw Error("Deployment ini memerlukan NODE_ENV=production dan DATABASE_TLS=1.");
  if (env.BETTER_AUTH_URL !== "https://nemu-loker.vercel.app")
    throw Error("BETTER_AUTH_URL harus https://nemu-loker.vercel.app untuk proyek ini.");
  if (project?.projectName !== "nemu-loker" || !project.projectId || !project.orgId)
    throw Error("Folder harus ditautkan ke proyek nemu-loker melalui vercel link.");
}

export function redactOutput(output, env) {
  const url = new URL(env.DATABASE_URL);
  const values = [env.DATABASE_URL, env.BETTER_AUTH_SECRET, env.CRON_SECRET, env.VERCEL_OIDC_TOKEN, url.password, decodeURIComponent(url.password)].filter(Boolean);
  let clean = String(output);
  for (const value of new Set(values)) clean = clean.replaceAll(value, "[REDACTED]");
  return clean.replace(/mysql:\/\/[^\s"']+/g, "[DATABASE_URL]");
}

// Only this explicit allowlist is uploaded. Local OIDC/session tokens stay local.
export async function deployVercel({ env, project, run, log = console.log }) {
  validateDeployment(env, project);
  const vercel = async (args, input) => run({ kind: "vercel", args: [...args, "--scope", scope], input });
  log("1/5 Memeriksa login Vercel dan audit dependency runtime...");
  await vercel(["whoami"]);
  await run({ kind: "npm", args: ["audit", "--omit=dev", "--audit-level=high"] });
  log("2/5 Membuat Prisma Client dan menyinkronkan schema TiDB...");
  await run({ kind: "node", args: ["node_modules/prisma/build/index.js", "generate"] });
  // Never add --accept-data-loss or --force-reset to a production sync.
  await run({ kind: "node", args: ["node_modules/prisma/build/index.js", "db", "push"] });
  if (env.NEMU_SEED_DEMO === "1") {
    log("Mengisi katalog demo fiktif; data posisi yang sudah ada dipertahankan...");
    await run({ kind: "node", args: ["scripts/seed.mjs"] });
  }
  log("3/5 Menyimpan environment Production pada proyek nemu-loker...");
  for (const key of [...productionKeys, ...(env.CRON_SECRET ? ["CRON_SECRET"] : [])]) {
    log(`Menyimpan ${key}...`);
    await vercel(["env", "add", key, "--environment", "production", "--force", "--yes"], env[key]);
  }
  log("4/5 Deploy production. Build di Vercel dapat memerlukan beberapa menit...");
  await vercel(["deploy", "--prod", "--yes"]);
  log("5/5 Memeriksa halaman dan koneksi database pada URL production...");
  await run({ kind: "node", args: ["scripts/deploy-smoke.mjs", env.BETTER_AUTH_URL] });
  log(`Deployment dan smoke test berhasil: ${env.BETTER_AUTH_URL}`);
  log("Pemrosesan CV memakai Node.js. Email dan AI mengikuti environment production.");
}

function commandRunner(env) {
  const npmCli = process.env.npm_execpath;
  if (!npmCli) throw Error("Jalankan melalui npm.cmd run deploy:vercel agar npx tersedia lintas platform.");
  return ({ kind, args, input }) => new Promise((resolveRun, reject) => {
    const argv = kind === "vercel" ? [npmCli, "exec", "--yes", "--", "vercel", ...args] : kind === "npm" ? [npmCli, ...args] : args;
    const child = spawn(process.execPath, argv, { env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    const pending = new Map();
    const emit = line => { if (line.trim()) console.log(redactOutput(line, env)); };
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding("utf8");
      pending.set(stream, "");
      stream.on("data", chunk => {
        const lines = (pending.get(stream) + chunk).split("\n");
        pending.set(stream, lines.pop());
        for (const line of lines) emit(line);
      });
    }
    child.stdin.on("error", () => {});
    // Secrets go through stdin, never command arguments or shell interpolation.
    child.stdin.end(input ?? "");
    child.once("error", error => reject(Error(`Proses tidak dapat dimulai: ${error.code || "unknown"}.`)));
    child.once("close", code => {
      for (const line of pending.values()) emit(line);
      if (code !== 0) reject(Error(`Tahap ${kind === "vercel" ? "Vercel " + args[0] : kind === "npm" ? "npm " + args[0] : args[0]} gagal (exit ${code}). Tahap berikutnya dihentikan.`));
      else resolveRun();
    });
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const stored = parseEnv(readFileSync(".env.vercel-production", "utf8"));
    const env = { ...process.env, ...stored, DATABASE_MIGRATION_URL: "", DATABASE_TLS_CA_FILE: "", LOCAL_MYSQL2_PATH: "" };
    const project = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
    validateDeployment(env, project);
    if (process.argv.includes("--check")) {
      console.log("Konfigurasi lokal valid: nemu-loker, " + env.BETTER_AUTH_URL);
      console.log("Tidak ada koneksi database, upload environment, atau deploy pada pemeriksaan ini.");
    } else await deployVercel({ env, project, run: commandRunner(env) });
  } catch (error) {
    console.error(error.code === "ENOENT" ? "File .env.vercel-production atau .vercel/project.json belum tersedia." : error.message);
    process.exitCode = 1;
  }
}
