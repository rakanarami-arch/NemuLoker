import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseEnv} from "node:util";
import {workerClientConfig,workerMessage} from "../runtime/ai-worker-client.mjs";
try{
  const config=workerClientConfig(parseEnv(readFileSync(".env.ai-worker","utf8")));
  const status=await fetch(new URL("/api/ai/status",config.endpoint),{redirect:"error",signal:AbortSignal.timeout(20000)});
  assert.equal(status.status,200);const state=await status.json();assert.equal(state.enabled,true);assert.equal(state.available,true);
  console.log("LULUS fitur AI aktif dan worker privat terhubung.");
  const rejected=await fetch(config.endpoint,{redirect:"error",signal:AbortSignal.timeout(10000)});assert.equal(rejected.status,401);
  console.log("LULUS endpoint worker menolak pengunjung tanpa token.");
  const probe=await workerMessage(config,{kind:"probe"});assert.equal(probe.status,200);assert.deepEqual(await probe.json(),{status:"ok"});
  console.log("LULUS inferensi Ollama sungguhan melalui aplikasi dan worker privat (data sintetis, tanpa CV pengguna).");
}catch{console.error("Uji AI belum lulus. Pastikan deploy terbaru Live, environment .env.render-ai telah diimpor, serta terminal ai:worker sudah terhubung.");process.exitCode=1}
