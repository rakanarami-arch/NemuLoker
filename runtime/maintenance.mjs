import {runCleanup} from "./cleanup.mjs";
const stateKey=Symbol.for("nemuloker.database-maintenance");
export function startMaintenance({execute=runCleanup,intervalMs=15*60*1000,report=()=>console.error("Pembersihan database belum berhasil. Periksa koneksi database.")}={}) {
  if(!Number.isInteger(intervalMs)||intervalMs<10)throw Error("Interval pembersihan tidak valid.");
  if(globalThis[stateKey])return globalThis[stateKey].stop;
  let running=false,stopped=false;
  async function tick(){if(running||stopped)return;running=true;try{await execute()}catch{report()}finally{running=false}}
  const timer=setInterval(()=>void tick(),intervalMs);timer.unref();
  const stop=()=>{stopped=true;clearInterval(timer);if(globalThis[stateKey]?.stop===stop)delete globalThis[stateKey]};
  globalThis[stateKey]={stop};void tick();return stop;
}
