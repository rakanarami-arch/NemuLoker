import {aiTransport,privateWorkerConfig} from "../runtime/ai-worker-config.mjs";
import { isIP } from "node:net";
import { databaseTarget } from "../runtime/database-config.mjs";

export function privateHost(host) {
  const name = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (["localhost", "db", "mariadb", "ollama", "::1"].includes(name) || name.endsWith(".railway.internal")) return true;
  if (isIP(name) === 4) {
    const [a, b] = name.split(".").map(Number);
    return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  return false;
}

export function productionConfig(env = process.env) {
  const { url: database, tls } = databaseTarget(env);
  let origin;
  try { origin = new URL(env.BETTER_AUTH_URL); }
  catch { throw Error("Isi DATABASE_URL dan BETTER_AUTH_URL dengan URL yang valid."); }
  if (origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/")
    throw Error("BETTER_AUTH_URL harus berupa origin aplikasi tanpa path atau kredensial.");
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  if (origin.protocol !== "https:" && !(loopback && origin.protocol === "http:"))
    throw Error("Domain publik memerlukan BETTER_AUTH_URL dengan HTTPS.");
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32 || /change|example|build-only/i.test(env.BETTER_AUTH_SECRET))
    throw Error("Gunakan BETTER_AUTH_SECRET acak minimal 32 karakter; simpan tetap antar-deploy.");
  if (!loopback && !privateHost(database.hostname) && !tls)
    throw Error("Database di luar jaringan privat memerlukan DATABASE_TLS=1.");
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("PORT harus 1 sampai 65535.");
  if (!loopback && env.NEMU_MAIL_MODE === "local") throw Error("Email lokal hanya tersedia pada localhost.");
  if (env.NEMU_MAIL_MODE === "resend" && (!env.RESEND_API_KEY || !env.NEMU_MAIL_FROM))
    throw Error("Mode resend memerlukan RESEND_API_KEY dan NEMU_MAIL_FROM.");
  if(env.NEMU_DEMO_ACCOUNTS&&!["0","1"].includes(env.NEMU_DEMO_ACCOUNTS))throw Error("NEMU_DEMO_ACCOUNTS harus 0 atau 1.");
  if(aiTransport(env)==="worker"&&env.NEMU_AI_ENABLED!=="0")privateWorkerConfig(env);
  const schemaMode=env.DATABASE_SCHEMA_MODE||"migrate";
  if (!["migrate","push"].includes(schemaMode)) throw Error("DATABASE_SCHEMA_MODE harus migrate atau push.");
  return { port, origin: origin.origin, public: !loopback, mailReady: env.NEMU_MAIL_MODE === "resend", aiEnabled: env.NEMU_AI_ENABLED !== "0", schemaMode };
}
