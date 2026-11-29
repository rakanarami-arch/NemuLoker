import fs from "node:fs/promises";
import path from "node:path";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {chromium} from "@playwright/test";
// No network interception: a green result requires real provider responses.
const root=process.cwd(),appRoot=path.resolve(process.env.NEMU_MAP_APP_ROOT||root),origin="http://127.0.0.1:33134";
const folder=path.join(root,".env.map-verification");await fs.mkdir(folder,{recursive:true});
const report={startedAt:new Date().toISOString(),status:"not_verified",interceptedNetwork:false,provider:"OpenFreeMap",responses:[],failures:[],policy:[],errors:[]};
const server=spawn(process.execPath,[createRequire(import.meta.url).resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p","33134"],{cwd:appRoot,windowsHide:true,env:{...process.env,BETTER_AUTH_URL:origin},stdio:"ignore"});
let browser,context,created=false;
try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)throw Error("Server uji berhenti; periksa build dan port 33134");try{if((await fetch(origin,{signal:AbortSignal.timeout(2000)})).ok){ready=true;break}}catch{}await delay(250)}if(!ready)throw Error("Server uji belum siap");
  browser=await chromium.launch({executablePath:process.env.EDGE_PATH||(process.platform==="win32"?"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe":undefined)});
  context=await browser.newContext({baseURL:origin,viewport:{width:390,height:844}});context.setDefaultTimeout(20000);
  const saved=await context.request.post("/api/profil",{headers:{Origin:origin},multipart:{action:"save",age:"17",education:"siswa"}});if(saved.status()!==200)throw Error("Profil rekaan gagal dibuat");created=true;
  const page=await context.newPage();
  await page.addInitScript(()=>{
    window.liveMapPolicy=[];window.liveTileRequests=[];window.liveMaps=[];let library;
    document.addEventListener("securitypolicyviolation",e=>window.liveMapPolicy.push({directive:e.effectiveDirective,url:e.blockedURI}));
    Object.defineProperty(window,"maplibregl",{configurable:true,get:()=>library,set:value=>{
      library=new Proxy(value,{get(target,key,receiver){const original=Reflect.get(target,key,receiver);if(key!=="Map")return original;
        return new Proxy(original,{construct(Type,args){const options=args[0],transform=options.transformRequest;options.transformRequest=(url,type)=>{if(type==="Tile")window.liveTileRequests.push(url);return transform?transform(url,type):{url}};
          const map=Reflect.construct(Type,args);window.liveMaps.push(map);return map;
        }});
      }});
    }});
  });
  const requests=[];
  page.on("request",r=>{if(r.url().startsWith("https://tiles.openfreemap.org/"))requests.push(r.url())});
  page.on("response",r=>{if(r.url().startsWith("https://tiles.openfreemap.org/"))report.responses.push({url:r.url(),status:r.status()})});
  page.on("requestfailed",r=>{if(r.url().startsWith("https://tiles.openfreemap.org/"))report.failures.push({url:r.url(),error:r.failure()?.errorText})});
  page.on("pageerror",e=>report.errors.push(e.message));
  await page.goto("/lowongan/demo-01");report.providerRequestsBeforeOpen=requests.length;
  await page.getByRole("button",{name:"Peta Kota Bandung",exact:true}).click();
  let evidence;
  for(let i=0;i<120;i++){
    evidence=await page.evaluate(()=>{const map=window.liveMaps.at(-1);return {tileUrls:window.liveTileRequests,styleLoaded:!!map?.isStyleLoaded(),tilesLoaded:!!map?.areTilesLoaded(),hasPins:!!map?.getLayer("pins"),pinsLoaded:!!map?.getSource("jobs")?.loaded(),offline:!!map?.getStyle()?.layers?.some(layer=>layer.id==="offline-background"),version:window.maplibregl?.version}});
    const goodTiles=report.responses.filter(r=>r.status===200&&evidence.tileUrls.includes(r.url));
    const appReady=await page.getByText("Peta siap.",{exact:true}).count()>0;
    if(goodTiles.length&&evidence.styleLoaded&&evidence.tilesLoaded&&evidence.hasPins&&evidence.pinsLoaded&&!evidence.offline&&appReady){report.status="verified_real_tiles";break}
    if(evidence.offline||report.failures.some(r=>r.error?.includes("NETWORK_ACCESS_DENIED")))break;
    await delay(500);
  }
  report.evidence=evidence;report.policy=await page.evaluate(()=>window.liveMapPolicy);
  const successfulTiles=report.responses.filter(r=>r.status===200&&evidence?.tileUrls.includes(r.url));report.successfulTileResponses=successfulTiles.length;
  if(report.failures.some(r=>r.error?.includes("NETWORK_ACCESS_DENIED")))report.status="network_blocked";
  else if(report.policy.length)report.status="policy_failure";
  else if(report.status!=="verified_real_tiles")report.status="provider_not_verified";
  if(report.providerRequestsBeforeOpen!==0||report.errors.length)report.status="application_failure";
  await page.locator('section[aria-label="Peta Kota Bandung"]').screenshot({path:path.join(folder,"live-map-current.png"),style:'.skip:not(:focus){visibility:hidden}'});
  if(report.status!=="verified_real_tiles")process.exitCode=report.status==="network_blocked"?2:1;
}catch(error){report.error=error.message;report.status="test_failure";process.exitCode=1}
finally{
  if(context&&created){try{report.fixtureErased=(await context.request.post("/api/profil",{headers:{Origin:origin},multipart:{action:"erase"}})).status()===200}catch{report.fixtureErased=false}if(!report.fixtureErased)process.exitCode=1}
  await browser?.close();if(server.exitCode===null){const closed=new Promise(resolve=>server.once("close",resolve));server.kill();await Promise.race([closed,delay(3000)])}
  report.finishedAt=new Date().toISOString();await fs.writeFile(path.join(folder,"live-report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));console.log("Laporan: "+path.join(folder,"live-report.json"));
}
