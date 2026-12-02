import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { parseEnv } from "node:util";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function replaceDatabasePassword(source, password) {
  if (!password || /[\r\n\0]/.test(password)) throw Error("Password kosong atau memuat karakter baris baru.");
  const entries = source.match(/^DATABASE_URL=[^\r\n]*/gm);
  if (entries?.length !== 1) throw Error("File harus memuat tepat satu baris DATABASE_URL.");
  let url;
  try { url = new URL(parseEnv(source).DATABASE_URL); }
  catch { throw Error("DATABASE_URL belum valid."); }
  if (url.protocol !== "mysql:" || !url.hostname || !url.username)
    throw Error("DATABASE_URL harus menunjuk database MySQL/TiDB dengan username.");
  // Encode explicitly so a literal '%' cannot be mistaken for an escape sequence.
  url.password = encodeURIComponent(password);
  return source.replace(/^DATABASE_URL=[^\r\n]*/m, () => "DATABASE_URL=" + url.toString());
}

export async function readSecret(label = "Tempel password database terbaru dari TiDB, lalu Enter (teks disembunyikan): ") {
  if (!process.stdin.isTTY) throw Error("Jalankan langsung dari terminal interaktif agar password tidak ditampilkan.");
  const muted = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const prompt = createInterface({ input: process.stdin, output: muted, terminal: true, historySize: 0 });
  process.stdout.write(label);
  try {
    return await new Promise((resolveSecret, reject) => {
      let answered = false;
      prompt.once("SIGINT", () => reject(Error("Pembaruan password dibatalkan.")));
      prompt.once("close", () => { if (!answered) reject(Error("Pembaruan password dibatalkan.")); });
      prompt.question("", value => { answered = true; resolveSecret(value); });
    });
  } finally {
    prompt.close();
    muted.end();
    process.stdout.write("\n");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const file = ".env.vercel-production";
    const source = readFileSync(file, "utf8");
    const password = await readSecret();
    writeFileSync(file, replaceDatabasePassword(source, password));
    console.log("Password pada konfigurasi privat diperbarui. Nilai password tidak ditampilkan.");
    console.log("Lanjutkan dengan: npm.cmd run deploy:vercel");
  } catch (error) {
    console.error(error.code === "ENOENT" ? "File .env.vercel-production belum tersedia." : error.message);
    process.exitCode = 1;
  }
}
