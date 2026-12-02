import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateDeployment, redactOutput } from "./deploy-vercel.mjs";

function commandRunner(env) {
  return async function run(program, args, extra = {}) {
    return new Promise((resolve, reject) => {
      const child = spawn(program, args, { env: extra.env || env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
      for (const stream of [child.stdout, child.stderr]) {
        stream.setEncoding("utf8"); let pending = "";
        stream.on("data", chunk => {
          const lines = (pending + chunk).split("\n"); pending = lines.pop();
          for (const line of lines) if (line.trim()) console.log(redactOutput(line, env));
        });
        stream.once("end", () => { if (pending.trim()) console.log(redactOutput(pending, env)); });
      }
      child.stdin.on("error", () => {}); child.stdin.end(extra.input || "");
      child.once("error", error => reject(Error(`Proses gagal dimulai: ${error.code}.`)));
      child.once("close", code => code === 0 || extra.allow?.includes(code) ? resolve(code) : reject(Error(`${args.join(" ")} gagal (exit ${code}). Tahap berikutnya dihentikan.`)));
    });
  };
}

export async function finishRelease({env,project,npm,run,log=console.log}) {
  if (!npm) throw Error("Jalankan melalui npm.cmd run finish:release.");
  validateDeployment(env,project);
  if (!env.CRON_SECRET) throw Error("CRON_SECRET privat belum disiapkan.");
  const npmRun = (args, extra) => run(process.execPath, [npm, ...args], extra);
  const vercel = (args, extra) => npmRun(["exec", "--yes", "--", "vercel", ...args, "--scope", "rakanarami-archs-projects"], extra);
  log("1/6 Memasang paket terkunci dan memeriksa dependency runtime...");
  await npmRun(["install", "--include=dev"]);
  await npmRun(["audit", "--omit=dev", "--audit-level=high"]);
  await npmRun(["run", "db:generate"]);
  log("2/6 Menjalankan unit, keamanan dokumen, lint, dan TypeScript...");
  const isolatedEnv = { ...env, DATABASE_URL: "mysql://build:build@127.0.0.1:3306/nemuloker", DATABASE_TLS: "0", BETTER_AUTH_URL: "http://127.0.0.1:3000", BETTER_AUTH_SECRET: randomBytes(48).toString("hex"), OLLAMA_BASE_URL: "http://127.0.0.1:11434" };
  const testEnv = { ...isolatedEnv, NEMU_AI_ENABLED: "1" };
  for (const args of [["test"], ["run", "test:offline"], ["run", "test:production"], ["run", "test:maintenance"], ["run", "test:account-mail"], ["run", "lint"], ["run", "typecheck"]]) await npmRun(args, { env: testEnv });
  log("3/6 Build dan verifikasi seluruh aset worker CV...");
  const buildEnv = { ...isolatedEnv, NEMU_AI_ENABLED: env.NEMU_AI_ENABLED };
  await npmRun(["run", "build"], { env: buildEnv });
  await run(process.execPath, ["scripts/verify-cv-bundle.mjs"]);
  log("4/6 Menyimpan source dan memeriksa berkas privat sebelum push...");
  await run("git", ["add", "--all"]);
  await npmRun(["run", "release:check"]);
  await run("git", ["diff", "--cached", "--check"]);
  const changed = await run("git", ["diff", "--cached", "--quiet"], { allow: [1] });
  if (changed === 1) await run("git", ["commit", "-m", "Jalankan pemrosesan CV dan maintenance pada Vercel"]);
  log("5/6 Menyimpan secret maintenance dan menerbitkan versi production...");
  await vercel(["env", "add", "CRON_SECRET", "--environment", "production", "--force", "--yes"], { input: env.CRON_SECRET });
  await run("git", ["push", "origin", "main"]);
  await vercel(["deploy", "--prod", "--yes"]);
  log("6/6 Memeriksa situs dan alur CV sebenarnya menggunakan sesi uji sendiri...");
  await run(process.execPath, ["scripts/deploy-smoke.mjs", env.BETTER_AUTH_URL]);
  await run(process.execPath, ["scripts/test-cv-production.mjs", env.BETTER_AUTH_URL]);
  log("SELESAI: source tersimpan di GitHub, deploy dan pemeriksaan CV production berhasil.");
  log(env.BETTER_AUTH_URL);
  log("AI dan email tetap mengikuti konfigurasi production yang dipilih tim.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let env;
  try {
    env = { ...process.env, ...parseEnv(readFileSync(".env.vercel-production", "utf8")), DATABASE_TLS_CA_FILE: "", DATABASE_MIGRATION_URL: "", LOCAL_MYSQL2_PATH: "" };
    const project = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
    await finishRelease({env,project,npm:process.env.npm_execpath,run:commandRunner(env)});
  } catch (error) {
    const message=error.code === "ENOENT" ? "File privat production atau tautan proyek Vercel belum tersedia." : error.message;
    console.error(env?.DATABASE_URL ? redactOutput(message, env) : message);
    process.exitCode=1;
  }
}
