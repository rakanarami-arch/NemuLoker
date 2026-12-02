import {test,expect,vi,afterEach} from "vitest";
import {createAiRelay} from "../runtime/ai-relay.mjs";
import {workerRequest} from "../runtime/ai-worker-route.mjs";
import {workerClientConfig,workerMessage,processWorkerJob} from "../runtime/ai-worker-client.mjs";
import {productionConfig} from "../scripts/production-config.mjs";
import {renderEnvironment} from "../scripts/prepare-render.mjs";
import {parseEnv} from "node:util";
const env={NEMU_AI_ENABLED:"1",NEMU_AI_TRANSPORT:"worker",NEMU_AI_WORKER_SECRET:"w".repeat(48),OLLAMA_MODEL:"model-uji",OLLAMA_NO_CLOUD:"1"};
const payload={model:env.OLLAMA_MODEL,messages:[{role:"user",content:"Teks rekaan tersamarkan."}],format:{type:"object"},options:{num_predict:64}};
const request=(method="GET",body?:object,extra:Record<string,string>={})=>new Request("https://app.example.test/api/internal/ai-worker",{method,headers:{Authorization:"Bearer "+env.NEMU_AI_WORKER_SECRET,"X-Nemu-Model":env.OLLAMA_MODEL,"Content-Type":"application/json",...extra},...(body?{body:JSON.stringify(body)}:{})});
afterEach(()=>vi.useRealTimers());
test("unauthenticated workers cannot claim jobs or advertise readiness",async()=>{
  const relay=createAiRelay();
  expect((await workerRequest(request("GET",undefined,{Authorization:"Bearer wrong"}),env,relay)).status).toBe(401);
  expect(relay.online(env.OLLAMA_MODEL)).toBe(false);
  expect((await workerRequest(request(),{...env,NEMU_AI_ENABLED:"0"},relay)).status).toBe(503);
  expect((await workerRequest(request("GET",undefined,{"X-Nemu-Model":"another-model"}),env,relay)).status).toBe(409);
});
test("missing worker fails immediately; heartbeat expires rather than claiming persistent availability",async()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date("2026-12-02T00:00:00Z"));const relay=createAiRelay();
  await expect(relay.request(payload)).rejects.toThrow("belum terhubung");
  relay.heartbeat(env.OLLAMA_MODEL);expect(relay.online(env.OLLAMA_MODEL)).toBe(true);
  await vi.advanceTimersByTimeAsync(45001);expect(relay.online(env.OLLAMA_MODEL)).toBe(false);
});
test("one claim per job, wrong leases rejected, successful completion removes private input",async()=>{
  const relay=createAiRelay();relay.heartbeat(env.OLLAMA_MODEL);const pending=relay.request(payload);
  const response=await workerRequest(request(),env,relay),job=await response.json();expect(response.status).toBe(200);
  expect((await workerRequest(request(),env,relay)).status).toBe(204);
  expect((await workerRequest(request("POST",{kind:"result",id:job.id,lease:"wrong",content:"{}"}),env,relay)).status).toBe(410);
  expect((await workerRequest(request("POST",{kind:"result",id:job.id,lease:job.lease,content:'{"ready":true}'}),env,relay)).status).toBe(200);
  expect(await pending).toEqual({message:{content:'{"ready":true}'}});
  expect(relay.claim(env.OLLAMA_MODEL)).toBeNull();expect(relay.finish(job.id,job.lease,"{}" )).toBe(false);
});
test("timed out requests are removed and late results cannot restore them",async()=>{
  vi.useFakeTimers();const relay=createAiRelay({timeoutMs:100});relay.heartbeat(env.OLLAMA_MODEL);
  const pending=relay.request(payload),rejected=expect(pending).rejects.toThrow("tiga menit"),job=relay.claim(env.OLLAMA_MODEL);
  await vi.advanceTimersByTimeAsync(101);await rejected;
  expect(relay.finish(job!.id,job!.lease,"{}" )).toBe(false);
});
test("queue capacity and response body limits are bounded",async()=>{
  const relay=createAiRelay();relay.heartbeat(env.OLLAMA_MODEL);
  const a=relay.request(payload),b=relay.request(payload);const checks=[expect(a).rejects.toThrow("belum terhubung"),expect(b).rejects.toThrow("belum terhubung")];
  await expect(relay.request(payload)).rejects.toThrow("permintaan baru");
  const oversized=request("POST",{kind:"result",content:"x".repeat(133000)});expect((await workerRequest(oversized,env,relay)).status).toBe(413);
  relay.disconnect();await Promise.all(checks);
});
test("worker sends only model requests to local Ollama; bearer token goes exclusively to its app",async()=>{
  const relay=createAiRelay(),config=workerClientConfig({...env,NEMU_AI_APP_URL:"https://app.example.test",OLLAMA_BASE_URL:"http://127.0.0.1:11434"});
  const fetchImpl=async(url:string,options:any={})=>{
    if(url===config.target){expect(options.headers.Authorization).toBeUndefined();expect(JSON.parse(options.body).model).toBe(env.OLLAMA_MODEL);return Response.json({message:{content:'{"ready":true}'}})}
    expect(url).toBe(config.endpoint);expect(options.headers.Authorization).toBe("Bearer "+env.NEMU_AI_WORKER_SECRET);
    return workerRequest(new Request(url,options),env,relay);
  };
  await workerMessage(config,{kind:"heartbeat"},{fetchImpl});const pending=relay.request(payload);
  expect(await processWorkerJob(config,{fetchImpl})).toBe(true);expect(await pending).toEqual({message:{content:'{"ready":true}'}});
});
test("worker rejects public Ollama endpoints and cloud models before sending any document",()=>{
  expect(()=>workerClientConfig({...env,NEMU_AI_APP_URL:"https://app.example.test",OLLAMA_BASE_URL:"https://evil.example"})).toThrow("privat");
  expect(()=>workerClientConfig({...env,NEMU_AI_APP_URL:"https://app.example.test",OLLAMA_MODEL:"model:cloud"})).toThrow("lokal");
});

test("Render exports the worker token/model and refuses enabling a worker without its separate secret",()=>{
  const source={...env,DATABASE_URL:"mysql://user:synthetic@db:3306/nemuloker",BETTER_AUTH_URL:"https://app.example.test",BETTER_AUTH_SECRET:"a".repeat(48)};
  const output=parseEnv(renderEnvironment(source));
  expect(output.NEMU_AI_TRANSPORT).toBe("worker");expect(output.NEMU_AI_WORKER_SECRET).toBe(env.NEMU_AI_WORKER_SECRET);expect(output.OLLAMA_MODEL).toBe(env.OLLAMA_MODEL);
  expect(output.OLLAMA_BASE_URL).toBeUndefined();expect(output.BETTER_AUTH_SECRET).not.toBe(output.NEMU_AI_WORKER_SECRET);
  expect(()=>productionConfig({...source,NEMU_AI_WORKER_SECRET:""})).toThrow("Token worker");
});
