import {aiRelay} from "@/runtime/ai-relay.mjs";
export const dynamic="force-dynamic";
export function GET(){
  const enabled=process.env.NEMU_AI_ENABLED!=="0";
  const available=enabled&&(process.env.NEMU_AI_TRANSPORT!=="worker"||aiRelay().online(process.env.OLLAMA_MODEL));
  return Response.json({enabled,available},{headers:{"Cache-Control":"no-store"}});
}
