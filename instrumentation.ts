export async function register(){
  if(process.env.NEXT_RUNTIME!=="nodejs")return;
  const {pathToFileURL}=await import("node:url");
  const {join}=await import("node:path");
  const {startMaintenance}=await import(
    /* webpackIgnore: true */ pathToFileURL(join(process.cwd(),"runtime","maintenance.mjs")).href
  );
  startMaintenance();
}
