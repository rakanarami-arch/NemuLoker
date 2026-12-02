import {privateWorkerConfig} from "./ai-worker-config.mjs";
import {ollamaTarget} from "../lib/ollama-target.mjs";
export function workerClientConfig(env){
  const config=privateWorkerConfig(env);let origin;
  try{origin=new URL(env.NEMU_AI_APP_URL)}catch{throw Error("Isi NEMU_AI_APP_URL dengan origin aplikasi.")}
  if(origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash||!(origin.protocol==="https:"||(origin.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(origin.hostname))))throw Error("Origin worker harus HTTPS atau localhost pengujian.");
  const target=ollamaTarget({...env,NEMU_AI_ENABLED:"1"});
  return {...config,endpoint:new URL("/api/internal/ai-worker",origin).href,target,tags:new URL("/api/tags",target).href};
}
export async function boundedJson(response,limit=160000){
  if(!response.body)throw Error("Respons kosong.");
  const reader=response.body.getReader(),parts=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error("Respons melebihi batas.")}parts.push(value)}
  return JSON.parse(Buffer.concat(parts).toString("utf8"));
}
export function workerHeaders(config){return {Authorization:"Bearer "+config.secret,"X-Nemu-Model":config.model,"Content-Type":"application/json"}}
export async function workerMessage(config,value,{fetchImpl=fetch,signal}={}){
  const timeout=value.kind==="probe"?180000:15000;
  return fetchImpl(config.endpoint,{method:"POST",headers:workerHeaders(config),body:JSON.stringify(value),redirect:"error",cache:"no-store",signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout)});
}
export async function processWorkerJob(config,{fetchImpl=fetch,signal}={}){
  const claimed=await fetchImpl(config.endpoint,{headers:workerHeaders(config),redirect:"error",cache:"no-store",signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)});
  if(claimed.status===204)return false;
  if([401,409].includes(claimed.status))throw Object.assign(Error("Konfigurasi token/model worker dan Render belum sama."),{fatal:true});
  if(claimed.status!==200)throw Error("Server worker belum tersedia.");
  const job=await boundedJson(claimed);
  if(typeof job.id!=="string"||typeof job.lease!=="string"||job.request?.model!==config.model||!Array.isArray(job.request.messages)||!job.request.messages.every(value=>["user","system"].includes(value.role)&&typeof value.content==="string")||!job.request.format||typeof job.request.format!=="object")throw Error("Pekerjaan tidak valid.");
  try{
    const timeout=Math.max(1,Math.min(180000,Number(job.timeoutMs)||180000));
    const response=await fetchImpl(config.target,{method:"POST",redirect:"error",headers:{"Content-Type":"application/json"},signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout),body:JSON.stringify({model:config.model,stream:false,think:false,format:job.request.format,messages:job.request.messages,options:{temperature:0,num_predict:Math.max(1,Math.min(6000,Number(job.request.options?.num_predict)||6000))},keep_alive:"10m"})});
    if(!response.ok)throw Error();
    const result=await boundedJson(response,128000);
    if(typeof result.message?.content!=="string")throw Error();
    const sent=await workerMessage(config,{kind:"result",id:job.id,lease:job.lease,content:result.message.content},{fetchImpl,signal});
    if(![200,410].includes(sent.status))throw Error();
    return true;
  }catch{
    await workerMessage(config,{kind:"error",id:job.id,lease:job.lease},{fetchImpl,signal}).catch(()=>{});
    return true;
  }
}
