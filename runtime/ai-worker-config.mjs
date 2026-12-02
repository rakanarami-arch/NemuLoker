export function aiTransport(env=process.env){
  const value=env.NEMU_AI_TRANSPORT||"direct";
  if(!["direct","worker"].includes(value))throw Error("NEMU_AI_TRANSPORT harus direct atau worker.");
  return value;
}
export function privateWorkerConfig(env=process.env){
  if(!env.NEMU_AI_WORKER_SECRET||env.NEMU_AI_WORKER_SECRET.length<32||/[\r\n\0]/.test(env.NEMU_AI_WORKER_SECRET))throw Error("Token worker AI privat belum valid.");
  if(env.OLLAMA_NO_CLOUD!=="1"||!env.OLLAMA_MODEL||!/^[a-z0-9][a-z0-9._:/-]{0,159}$/i.test(env.OLLAMA_MODEL)||/cloud|:remote/i.test(env.OLLAMA_MODEL))throw Error("Worker AI memerlukan model Ollama lokal dan OLLAMA_NO_CLOUD=1.");
  return {secret:env.NEMU_AI_WORKER_SECRET,model:env.OLLAMA_MODEL};
}
