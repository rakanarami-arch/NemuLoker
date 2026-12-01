export async function register(){
  if(process.env.NEXT_RUNTIME!=="nodejs")return;
  const {startMaintenance}=await import("./runtime/maintenance.mjs");
  startMaintenance();
}
