import {randomUUID} from "node:crypto";
const stateKey=Symbol.for("nemuloker.private-ai-worker.v1");
export class PrivateAiError extends Error{constructor(message){super(message);this.name="NemuPrivateAiError"}}
export function createAiRelay({now=()=>Date.now(),timeoutMs=180000}={}){
  const jobs=new Map();let lastSeen=0,model="";
  const online=expected=>lastSeen>0&&now()-lastSeen<45000&&model===expected;
  function settle(job,ok,value){
    if(!jobs.delete(job.id))return false;
    clearTimeout(job.timer);job.request=null;
    if(ok)job.resolve(value);else job.reject(new PrivateAiError(value));
    return true;
  }
  return {
    heartbeat(expected){lastSeen=now();model=expected},
    online,
    request(request){
      if(!online(request.model))return Promise.reject(new PrivateAiError("Ollama belum terhubung ke aplikasi. Jalankan worker privat lalu coba lagi."));
      if(jobs.size>=2)return Promise.reject(new PrivateAiError("Ollama belum tersedia untuk permintaan baru. Tunggu penilaian sebelumnya selesai."));
      if(Buffer.byteLength(JSON.stringify(request))>96000)return Promise.reject(new PrivateAiError("Ollama belum dapat menerima CV sepanjang ini. Ringkas CV lalu coba lagi."));
      return new Promise((resolve,reject)=>{
        const job={id:randomUUID(),lease:null,deadline:now()+timeoutMs,request:structuredClone(request),resolve,reject,timer:null};
        job.timer=setTimeout(()=>settle(job,false,"Ollama belum selesai dalam tiga menit. CV asli tetap tersimpan."),timeoutMs);job.timer.unref?.();jobs.set(job.id,job);
      });
    },
    claim(expected){
      lastSeen=now();model=expected;
      for(const job of jobs.values())if(!job.lease&&job.request?.model===expected){
        job.lease=randomUUID();return {id:job.id,lease:job.lease,timeoutMs:Math.max(1,job.deadline-now()),request:structuredClone(job.request)};
      }
      return null;
    },
    finish(id,lease,content){
      const job=jobs.get(id);if(!job||job.lease!==lease||now()>=job.deadline)return false;
      return settle(job,true,{message:{content}});
    },
    fail(id,lease){const job=jobs.get(id);return !!job&&job.lease===lease&&settle(job,false,"Ollama belum memberi penilaian yang dapat dibaca. Coba lagi atau lanjut melamar.")},
    disconnect(){lastSeen=0;model="";for(const job of [...jobs.values()])settle(job,false,"Ollama belum terhubung ke aplikasi. Jalankan worker privat lalu coba lagi.")},
  };
}
export function aiRelay(){return globalThis[stateKey]??=createAiRelay()}
