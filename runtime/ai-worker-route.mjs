import {cronAuthorized as authorized} from "./cron-auth.mjs";
import {aiRelay} from "./ai-relay.mjs";
import {aiTransport,privateWorkerConfig} from "./ai-worker-config.mjs";
const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
export async function workerRequest(req,env=process.env,relay=aiRelay()){
  const json=(value,status=200)=>Response.json(value,{status,headers});
  if(!authorized(req.headers.get("authorization"),env.NEMU_AI_WORKER_SECRET))return json({error:"Akses ditolak."},401);
  let config;
  try{config=privateWorkerConfig(env);if(env.NEMU_AI_ENABLED!=="1"||aiTransport(env)!=="worker")throw Error()}catch{return json({error:"Worker AI belum diaktifkan pada server."},503)}
  if(req.headers.get("x-nemu-model")!==config.model)return json({error:"Model worker tidak sesuai konfigurasi server."},409);
  if(req.method==="GET"){
    const job=relay.claim(config.model);return job?json(job):new Response(null,{status:204,headers});
  }
  if(req.method!=="POST")return json({error:"Metode tidak didukung."},405);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return json({error:"Kirim JSON."},415);
  try{
    const reader=req.body?.getReader();if(!reader)return json({error:"Isian kosong."},400);
    const chunks=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>132000){await reader.cancel();return json({error:"Hasil terlalu besar."},413)}chunks.push(value)}
    const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if(data.kind==="heartbeat"){relay.heartbeat(config.model);return json({ok:true})}
    if(data.kind==="disconnect"){relay.disconnect();return json({ok:true})}
    if(data.kind==="probe"){
      const result=await relay.request({model:config.model,stream:false,think:false,format:{type:"object",properties:{ready:{type:"boolean"}},required:["ready"],additionalProperties:false},messages:[{role:"user",content:'Return only JSON {"ready":true}.'}],options:{temperature:0,num_predict:64}});
      return JSON.parse(result.message.content)?.ready===true?json({status:"ok"}):json({error:"Model belum menjawab sesuai format."},422);
    }
    if(typeof data.id!=="string"||typeof data.lease!=="string")return json({error:"Pekerjaan tidak valid."},400);
    let accepted;
    if(data.kind==="error")accepted=relay.fail(data.id,data.lease);
    else if(data.kind==="result"&&typeof data.content==="string"&&data.content.length<=128000)accepted=relay.finish(data.id,data.lease,data.content);
    else return json({error:"Hasil tidak valid."},400);
    return json({ok:!!accepted},accepted?200:410);
  }catch{return json({error:"Pekerjaan AI belum dapat diselesaikan."},503)}
}
