import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { productionConfig } from "./production-config.mjs";
import {aiTransport,privateWorkerConfig} from "../runtime/ai-worker-config.mjs";
import { ollamaTarget } from "../lib/ollama-target.mjs";

export function renderEnvironment(source) {
  productionConfig(source);
  const values={NODE_ENV:"production",DATABASE_URL:source.DATABASE_URL,DATABASE_TLS:"1",DATABASE_SCHEMA_MODE:"push",BETTER_AUTH_SECRET:source.BETTER_AUTH_SECRET,NEMU_AI_ENABLED:source.NEMU_AI_ENABLED||"0",NEMU_MAIL_MODE:source.NEMU_MAIL_MODE||"disabled",NEMU_SEED_DEMO:"0",OLLAMA_NO_CLOUD:"1",NEMU_CV_WORKERS:"1"};
  if(source.NEMU_DEMO_ACCOUNTS)values.NEMU_DEMO_ACCOUNTS=source.NEMU_DEMO_ACCOUNTS;
  if(!["0","1"].includes(values.NEMU_AI_ENABLED))throw Error("NEMU_AI_ENABLED harus 0 atau 1.");
  if(!["disabled","resend"].includes(values.NEMU_MAIL_MODE))throw Error("Email Render menggunakan disabled atau resend.");
  if(values.NEMU_MAIL_MODE==="resend"){
    values.RESEND_API_KEY=source.RESEND_API_KEY;
    values.NEMU_MAIL_FROM=source.NEMU_MAIL_FROM;
  }
  if(values.NEMU_AI_ENABLED==="1"&&aiTransport(source)==="worker"){
    privateWorkerConfig(source);values.NEMU_AI_TRANSPORT="worker";values.NEMU_AI_WORKER_SECRET=source.NEMU_AI_WORKER_SECRET;values.OLLAMA_MODEL=source.OLLAMA_MODEL;
  }else if(values.NEMU_AI_ENABLED==="1"){
    if(source.OLLAMA_NO_CLOUD!=="1"||!source.OLLAMA_MODEL||/cloud|:remote/i.test(source.OLLAMA_MODEL)||!source.OLLAMA_BASE_URL)
      throw Error("AI privat memerlukan OLLAMA_NO_CLOUD=1, OLLAMA_MODEL dan OLLAMA_BASE_URL server yang dapat dijangkau Render.");
    const target=new URL(ollamaTarget(source));
    if(["localhost","[::1]"].includes(target.hostname)||target.hostname.startsWith("127."))
      throw Error("Ollama localhost laptop tidak dapat dipakai oleh instance Render terpisah. Gunakan alamat server privat yang dapat dijangkau Render.");
    values.OLLAMA_MODEL=source.OLLAMA_MODEL;
    values.OLLAMA_BASE_URL=source.OLLAMA_BASE_URL;
  }
  for(const value of Object.values(values))if(typeof value!=="string"||/[\r\n\0]/.test(value))throw Error("Konfigurasi harus satu baris per variabel.");
  // Values are JSON-quoted so #, spaces and quotes cannot alter a .env import.
  return Object.entries(values).map(([key,value])=>key+"="+JSON.stringify(value)).join("\n")+"\n";
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const path=".env.render-production";
    if(existsSync(path))throw Error("File privat Render sudah tersedia. Periksa file tersebut; tidak ditimpa otomatis.");
    const source=parseEnv(readFileSync(".env.vercel-production","utf8"));
    writeFileSync(path,renderEnvironment(source),{flag:"wx",mode:0o600});
    console.log("File privat .env.render-production dibuat tanpa menampilkan kredensial.");
    console.log("Import file tersebut melalui Environment > Add variable > Import from .env di Render.");
    console.log("BETTER_AUTH_URL mengikuti domain Render saat startup; isi manual bila memakai domain sendiri.");
  }catch(error){console.error(error.code==="ENOENT"?"Konfigurasi production privat belum tersedia.":error.message);process.exitCode=1}
}
