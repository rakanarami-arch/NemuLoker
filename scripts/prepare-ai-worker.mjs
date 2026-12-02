import {existsSync,readFileSync,writeFileSync} from "node:fs";
import {randomBytes} from "node:crypto";
import {parseEnv} from "node:util";
import {workerClientConfig} from "../runtime/ai-worker-client.mjs";
const read=path=>existsSync(path)?parseEnv(readFileSync(path,"utf8")):{};
const write=(path,values)=>writeFileSync(path,Object.entries(values).map(([key,value])=>key+"="+JSON.stringify(value)).join("\n")+"\n",{mode:0o600});
try{
  const production=read(".env.render-production"),existing=read(".env.ai-worker"),local=read("../../.env");
  const model=existing.OLLAMA_MODEL||production.OLLAMA_MODEL||local.OLLAMA_MODEL||"qwen3:4b";
  const secret=existing.NEMU_AI_WORKER_SECRET||randomBytes(48).toString("hex");
  const worker={NEMU_AI_APP_URL:existing.NEMU_AI_APP_URL||production.BETTER_AUTH_URL||"https://nemuloker.onrender.com",NEMU_AI_WORKER_SECRET:secret,OLLAMA_NO_CLOUD:"1",OLLAMA_MODEL:model,OLLAMA_BASE_URL:existing.OLLAMA_BASE_URL||"http://127.0.0.1:11434",NEMU_AI_WORKER_MINUTES:existing.NEMU_AI_WORKER_MINUTES||"120"};
  workerClientConfig(worker);
  const server={NEMU_AI_ENABLED:"1",NEMU_AI_TRANSPORT:"worker",NEMU_AI_WORKER_SECRET:secret,OLLAMA_NO_CLOUD:"1",OLLAMA_MODEL:model};
  write(".env.ai-worker",worker);write(".env.render-ai",server);
  if(production.DATABASE_URL)write(".env.render-production",{...production,...server});
  console.log("Konfigurasi privat siap; token tidak ditampilkan.");
  console.log("Import isi .env.render-ai melalui Environment Render, simpan dan deploy source terbaru.");
  console.log("Setelah Live, buka Ollama lalu jalankan npm.cmd run ai:worker di terminal laptop yang tetap terbuka.");
  console.log("Model lokal: "+model+". Jalankan npm.cmd run ai:check di terminal lain untuk uji inferensi sungguhan.");
}catch{console.error("Konfigurasi worker belum dapat dibuat. Periksa file privat, origin HTTPS dan model lokal.");process.exitCode=1}
