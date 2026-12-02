import {readFileSync} from "node:fs";
import {parseEnv} from "node:util";
import {setTimeout as pause} from "node:timers/promises";
import {workerClientConfig,boundedJson,workerMessage,processWorkerJob} from "../runtime/ai-worker-client.mjs";
const controller=new AbortController();let config,timer,heartbeat;
for(const signal of ["SIGINT","SIGTERM"])process.on(signal,()=>controller.abort());
try{
  const env={...process.env,...parseEnv(readFileSync(".env.ai-worker","utf8"))};config=workerClientConfig(env);
  const response=await fetch(config.tags,{redirect:"error",signal:AbortSignal.timeout(5000)});if(!response.ok)throw Error("Ollama belum dapat dihubungi.");
  const tags=await boundedJson(response);const model=tags.models?.find(value=>value.name===config.model);
  if(!model||model.remote_host||model.remote_model)throw Error("Model lokal belum tersedia. Buka Ollama dan pastikan model "+config.model+" sudah diunduh.");
  console.log("Model Ollama lokal siap: "+config.model);console.log("Worker privat berjalan. Biarkan terminal dan Ollama aktif selama demo. Ctrl+C untuk berhenti.");
  const minutes=Number(env.NEMU_AI_WORKER_MINUTES||120);if(!Number.isFinite(minutes)||minutes<1||minutes>480)throw Error("Durasi worker harus 1-480 menit.");
  timer=setTimeout(()=>controller.abort(),minutes*60000);
  heartbeat=setInterval(()=>{void workerMessage(config,{kind:"heartbeat"},{signal:controller.signal}).catch(()=>{})},10000);
  let connected=false,waiting=false;
  while(!controller.signal.aborted){
    try{
      const beat=await workerMessage(config,{kind:"heartbeat"},{signal:controller.signal});
      if([401,409].includes(beat.status))throw Object.assign(Error("Token/model belum cocok. Import .env.render-ai di Render, deploy, lalu jalankan worker lagi."),{fatal:true});
      if(beat.status!==200)throw Error();
      if(!connected){console.log("Terhubung ke aplikasi. Isi CV dan jawaban model tidak dicetak ke terminal.");connected=true}waiting=false;
      if(await processWorkerJob(config,{signal:controller.signal}))console.log("Satu pekerjaan AI selesai ditangani.");
    }catch(error){if(controller.signal.aborted)break;if(error.fatal)throw error;if(!waiting)console.log("Menunggu aplikasi. Pastikan deploy terbaru Live, konfigurasi AI sudah diimpor dan internet tersambung; worker mencoba kembali.");connected=false;waiting=true}
    await pause(3000,undefined,{signal:controller.signal}).catch(()=>{});
  }
}catch(error){console.error(error.code==="ENOENT"?"Jalankan npm.cmd run ai:prepare terlebih dahulu.":error.message||"Worker belum dapat dijalankan.");process.exitCode=1}
finally{clearTimeout(timer);clearInterval(heartbeat);if(config)await workerMessage(config,{kind:"disconnect"}).catch(()=>{});console.log("Worker privat berhenti.")}
