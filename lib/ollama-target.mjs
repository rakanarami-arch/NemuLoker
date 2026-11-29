import { privateHost } from "../scripts/production-config.mjs";

export function ollamaTarget(env = process.env) {
  if (env.NEMU_AI_ENABLED === "0") throw Error("Fitur AI belum diaktifkan pada server demo ini. Kamu tetap bisa memakai template CV atau melanjutkan melamar.");
  const port = Number(env.OLLAMA_PORT || 11434);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Port Ollama tidak valid.");
  let base;
  try { base = new URL(env.OLLAMA_BASE_URL || `http://127.0.0.1:${port}`); }
  catch { throw Error("Alamat Ollama privat belum valid."); }
  if (!["http:", "https:"].includes(base.protocol) || !privateHost(base.hostname) || base.username || base.password || base.pathname !== "/" || base.search || base.hash)
    throw Error("Ollama harus berada pada localhost atau jaringan privat yang diizinkan.");
  return new URL("/api/chat", base).href;
}
