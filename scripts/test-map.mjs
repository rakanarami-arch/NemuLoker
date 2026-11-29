import fs from "node:fs/promises";
import path from "node:path";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {chromium,expect} from "@playwright/test";
const root=process.cwd(),appRoot=path.resolve(process.env.NEMU_MAP_APP_ROOT||root),origin="http://127.0.0.1:33135";
const folder=path.join(root,".env.map-verification");await fs.mkdir(folder,{recursive:true});
const report={startedAt:new Date().toISOString(),renderer:"MapLibre GL actual vendor bundle",basemap:"controlled style or deliberately blocked; not proof of real internet tiles",tests:[],errors:[]};
const server=spawn(process.execPath,[createRequire(import.meta.url).resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p","33135"],{cwd:appRoot,windowsHide:true,env:{...process.env,BETTER_AUTH_URL:origin},stdio:"ignore"});
let browser;
function instrument(){
  window.testMaps=[];window.geoStarts=0;window.geoStops=0;
  let library;
  Object.defineProperty(window,"maplibregl",{configurable:true,get:()=>library,set:value=>{
    library=new Proxy(value,{get(target,key,receiver){const original=Reflect.get(target,key,receiver);if(key!=="Map")return original;
      return new Proxy(original,{construct(Type,args){const view=Reflect.construct(Type,args);window.testMaps.push(view);return view}});
    }});
  }});
}
function fakeGps(){
  let success,failure,id=0;
  Object.defineProperty(navigator,"geolocation",{configurable:true,value:{
    watchPosition(ok,fail){window.geoStarts++;success=ok;failure=fail;return ++id},
    clearWatch(){window.geoStops++},
  }});
  window.emitGps=(accuracy=15)=>success({coords:{latitude:-6.91711111337,longitude:107.60972222991,accuracy},timestamp:Date.now()});
  window.denyGps=()=>failure({code:1});
}
const baseStyle={version:8,glyphs:"https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",sources:{},layers:[{id:"test-background",type:"background",paint:{"background-color":"#eaf0e5"}}]};
async function scenario(name,fn,{age="17",education="siswa",native=false}={}){
  const context=await browser.newContext({baseURL:origin,viewport:{width:390,height:844}});let created=false;
  try{
    context.setDefaultTimeout(20000);await context.addInitScript(instrument);if(!native)await context.addInitScript(fakeGps);
    const res=await context.request.post("/api/profil",{headers:{Origin:origin},multipart:{action:"save",age,education}});assert.equal(res.status(),200);created=true;
    const page=await context.newPage();page.on("pageerror",error=>report.errors.push({test:name,error:error.message}));
    await fn(page,context);report.tests.push({name,passed:true});console.log("LULUS: "+name);
  }catch(error){report.tests.push({name,passed:false,error:error.message});console.error("GAGAL: "+name+": "+error.message);process.exitCode=1}
  finally{
    if(created){const erased=await context.request.post("/api/profil",{headers:{Origin:origin},multipart:{action:"erase"}});if(erased.status()!==200){report.errors.push({test:name,error:"Fixture belum dihapus"});process.exitCode=1}}
    await context.close();
  }
}
async function blocked(page){await page.route("https://tiles.openfreemap.org/**",route=>route.abort())}
async function open(page,url="/lowongan/demo-01"){
  await page.goto(url);await page.getByRole("button",{name:"Peta Kota Bandung",exact:true}).click();
  await expect(page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true})).toBeVisible();
  await page.waitForFunction(()=>{const map=window.testMaps.at(-1);return !!map?.getLayer("pins")&&map.getSource("jobs")?.loaded()});
  return page.locator('section[aria-label="Peta Kota Bandung"]');
}
async function ids(page){return page.evaluate(()=>{const features=window.testMaps.at(-1)?.getSource("jobs")?.serialize().data.features;return features?features.map(f=>f.properties.id).sort():[]})}
try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)throw Error("Server uji berhenti");try{if((await fetch(origin,{signal:AbortSignal.timeout(2000)})).ok){ready=true;break}}catch{}await delay(250)}assert.ok(ready);
  browser=await chromium.launch({executablePath:process.env.EDGE_PATH||(process.platform==="win32"?"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe":undefined)});
  await scenario("lazy loading, fallback, GPS, privasi, dan coba lagi",async page=>{
    let recover=false;const urls=[];
    await page.route("https://tiles.openfreemap.org/**",route=>recover&&route.request().url().endsWith("/styles/liberty")?route.fulfill({contentType:"application/json",body:JSON.stringify(baseStyle)}):route.abort());
    page.on("request",r=>urls.push(r.url()));
    await page.goto("/lowongan/demo-01");assert.equal(urls.filter(u=>u.includes("/vendor/maplibre")||u.includes("tiles.openfreemap.org")).length,0);
    await page.getByRole("button",{name:"Peta Kota Bandung",exact:true}).click();
    await expect(page.getByText(/Titik lowongan tampil tanpa jalan atau bangunan/)).toBeVisible();
    await page.waitForFunction(()=>window.testMaps.at(-1)?.getSource("jobs")?.loaded());
    assert.deepEqual(await ids(page),["demo-01"]);
    assert.equal(await page.evaluate(()=>window.geoStarts),0);
    const before=await page.evaluate(()=>window.testMaps.at(-1).getCenter().toArray());
    await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();await page.evaluate(()=>window.emitGps());
    await expect(page.getByText(/Akurasi sekitar 15 meter/)).toBeVisible();
    await page.evaluate(()=>window.emitGps(25));await expect(page.getByText(/Akurasi sekitar 25 meter/)).toBeVisible();
    await page.locator('section[aria-label="Peta Kota Bandung"]').screenshot({path:path.join(folder,"map-fallback-mobile.png")});
    assert.deepEqual(await page.evaluate(()=>window.testMaps.at(-1).getCenter().toArray()),before);
    assert.deepEqual(await ids(page),["demo-01"]);
    assert.ok(urls.every(u=>!u.includes("6.91711111337")&&!u.includes("107.60972222991")));
    const destination=new URL(await page.getByRole("link",{name:"Buka rute di Google Maps",exact:true}).getAttribute("href"));
    assert.deepEqual([...destination.searchParams],[['api','1'],['destination','-6.9175,107.6093']]);
    await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.copiedAddress=text}}}));
    await page.getByRole("button",{name:"Salin alamat",exact:true}).click();await expect(page.getByText("Alamat disalin.",{exact:true})).toBeVisible();
    assert.equal(await page.evaluate(()=>window.copiedAddress),"Area demo Alun-Alun Bandung");
    await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("fixture clipboard denied")}}}));
    await page.getByRole("button",{name:"Salin alamat",exact:true}).click();await expect(page.getByText(/salin secara manual/)).toBeVisible();
    await page.evaluate(()=>{Object.defineProperty(document,"hidden",{configurable:true,value:true});document.dispatchEvent(new Event("visibilitychange"))});
    await expect(page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true})).toBeVisible();assert.equal(await page.evaluate(()=>window.geoStops),1);
    await page.evaluate(()=>{Object.defineProperty(document,"hidden",{configurable:true,value:false});document.dispatchEvent(new Event("visibilitychange"))});
    assert.equal(await page.evaluate(()=>window.geoStarts),1);
    await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();await page.evaluate(()=>window.emitGps());
    recover=true;await page.getByRole("button",{name:"Coba muat ulang peta",exact:true}).click();
    await expect(page.getByText("Peta siap.",{exact:true})).toBeVisible();assert.equal(await page.evaluate(()=>window.geoStops),2);
    assert.equal(await page.evaluate(()=>window.geoStarts),2);await expect(page.getByRole("button",{name:"Perbesar peta",exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();
    await page.getByRole("button",{name:"Tutup peta",exact:true}).click();assert.equal(await page.evaluate(()=>window.geoStops),3);
    await page.getByRole("button",{name:"Peta Kota Bandung",exact:true}).click();
    await expect(page.getByText("Peta siap.",{exact:true})).toBeVisible();assert.equal(await page.evaluate(()=>window.geoStarts),3);
    await page.locator('section[aria-label="Peta Kota Bandung"]').screenshot({path:path.join(folder,"map-mobile.png")});
  });
  await scenario("pin mengikuti pencarian dan filter, meliputi semua halaman",async page=>{
    await blocked(page);const section=await open(page,"/lowongan");
    const visibleCards=await page.locator(".catalog-list > *").count(),all=await ids(page);assert.ok(all.length>visibleCards);
    const expected=(await section.locator('li a[href^="/lowongan/"]').evaluateAll(links=>links.map(a=>decodeURIComponent(a.getAttribute("href").slice(10))))).sort();
    assert.deepEqual(all,expected);
    await page.evaluate(()=>window.testMaps.at(-1).jumpTo({center:[107.61,-6.916],zoom:10}));
    await page.waitForFunction(()=>window.testMaps.at(-1).queryRenderedFeatures({layers:["pins"]}).some(f=>f.properties.cluster_id!==undefined));
    const cluster=await page.evaluate(()=>{const map=window.testMaps.at(-1),hit=map.queryRenderedFeatures({layers:["pins"]}).find(f=>f.properties.cluster_id!==undefined),point=map.project(hit.geometry.coordinates);return {x:point.x,y:point.y,zoom:map.getZoom()}});
    await page.locator(".maplibregl-canvas").click({position:{x:cluster.x,y:cluster.y}});
    await expect.poll(()=>page.evaluate(()=>window.testMaps.at(-1).getZoom())).toBeGreaterThan(cluster.zoom);
    await section.getByRole("button",{name:/Tampilkan pin /}).first().click();
    await section.getByRole("searchbox").fill("tidak-ada-alamat-ini");
    await expect.poll(()=>ids(page)).toEqual([]);await expect(section.getByRole("link",{name:"Detail posisi",exact:true})).toHaveCount(0);
    await section.getByRole("searchbox").fill("");await expect.poll(()=>ids(page)).toEqual(all);
    await page.goto("/lowongan?q="+encodeURIComponent("Asisten katalog buku"));
    await page.getByRole("button",{name:"Peta Kota Bandung",exact:true}).click();
    const filtered=(await page.locator('section[aria-label="Peta Kota Bandung"] li a[href^="/lowongan/"]').evaluateAll(links=>links.map(a=>decodeURIComponent(a.getAttribute("href").slice(10))))).sort();
    assert.ok(filtered.includes("demo-01"));assert.ok(filtered.length<all.length);await expect.poll(()=>ids(page)).toEqual(filtered);
    await page.goto("/lowongan?kota=Kota%20Cimahi");await expect(page.getByRole("button",{name:"Peta Kota Bandung",exact:true})).toHaveCount(0);
  },{age:"20",education:"lulusan"});
  await scenario("CSS gagal lalu pulih tanpa memuat ulang halaman",async page=>{
    let failed=false;await blocked(page);
    await page.route("**/vendor/maplibre-gl.css",route=>{if(!failed){failed=true;return route.abort()}return route.continue()});
    await page.goto("/lowongan/demo-01");await page.getByRole("button",{name:"Peta Kota Bandung",exact:true}).click();
    await expect(page.getByText(/Peta tidak dapat ditampilkan pada perangkat ini/)).toBeVisible();
    await expect(page.getByRole("heading",{name:"Alamat penempatan",exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Coba muat ulang peta",exact:true}).click();
    await expect(page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true})).toBeVisible();assert.deepEqual(await ids(page),["demo-01"]);
  });
  await scenario("izin lokasi ditolak dan konteks HTTP tidak aman",async page=>{
    await blocked(page);await open(page);await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();await page.evaluate(()=>window.denyGps());
    await expect(page.getByText(/periksa izin lokasi browser/)).toBeVisible();assert.equal(await page.evaluate(()=>window.geoStops),1);
    await page.evaluate(()=>Object.defineProperty(window,"isSecureContext",{configurable:true,value:false}));
    await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();await expect(page.getByText(/buka situs melalui HTTPS atau localhost/)).toBeVisible();assert.equal(await page.evaluate(()=>window.geoStarts),1);
  });
  await scenario("browser GPS dengan koordinat simulasi",async(page,context)=>{
    await context.grantPermissions(["geolocation"]);await context.setGeolocation({latitude:-6.91711111337,longitude:107.60972222991,accuracy:17});
    await blocked(page);await open(page);await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();await expect(page.getByText(/Akurasi sekitar 17 meter/)).toBeVisible();
    await context.setGeolocation({latitude:-6.91722222337,longitude:107.60983333991,accuracy:23});await expect(page.getByText(/Akurasi sekitar 23 meter/)).toBeVisible();
    await page.getByRole("button",{name:"Matikan lokasi saya",exact:true}).click();await expect(page.getByText(/Akurasi sekitar/)).toHaveCount(0);
  },{native:true});
  await scenario("izin ditolak oleh browser asli tetap menyediakan alamat",async(page,context)=>{
    await context.grantPermissions([],{origin});await blocked(page);await open(page);
    assert.equal(await page.evaluate(()=>navigator.permissions.query({name:"geolocation"}).then(result=>result.state)),"denied");
    await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();
    await expect(page.getByText(/periksa izin lokasi browser/)).toBeVisible();
    await expect(page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true})).toBeVisible();
    await expect(page.getByRole("link",{name:"Buka rute di Google Maps",exact:true})).toBeVisible();
  },{native:true});
  await scenario("perangkat tanpa WebGL tetap menyediakan alamat dan rute",async page=>{
    await blocked(page);await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(String(type).startsWith("webgl"))return null;return get.call(this,type,...args)}});
    await page.goto("/lowongan/demo-01");await page.getByRole("button",{name:"Peta Kota Bandung",exact:true}).click();
    await expect(page.getByText(/Peta tidak dapat ditampilkan pada perangkat ini/)).toBeVisible();await expect(page.getByRole("link",{name:"Buka rute di Google Maps",exact:true})).toBeVisible();
  });
  await scenario("kegagalan sumber pin menghentikan GPS dan tidak ditutupi event load",async page=>{
    await blocked(page);await open(page);await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();await page.evaluate(()=>window.emitGps());
    await page.evaluate(()=>{const map=window.testMaps.at(-1);map.fire("error",{sourceId:"jobs",error:new Error("fixture source failure")});map.fire("load")});
    await expect(page.getByText(/Peta tidak dapat ditampilkan pada perangkat ini/)).toBeVisible();assert.equal(await page.evaluate(()=>window.geoStops),1);
    await expect(page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true})).toHaveCount(0);
  });
  await scenario("perubahan kelayakan profil menghapus peta dan menghentikan GPS",async(page,context)=>{
    await blocked(page);await open(page);await page.getByRole("button",{name:"Tampilkan lokasi saya",exact:true}).click();await page.evaluate(()=>window.emitGps());
    const changed=await context.request.post("/api/profil",{headers:{Origin:origin},multipart:{action:"save",age:"14",education:"siswa"}});assert.equal(changed.status(),200);
    await page.evaluate(()=>window.dispatchEvent(new Event("pageshow")));
    await expect(page.locator('section[aria-label="Peta Kota Bandung"]')).toHaveCount(0);
    assert.equal(await page.evaluate(()=>window.geoStops),1);await expect(page.getByText("Lokasi kamu",{exact:true})).toHaveCount(0);
  });
}catch(error){report.failure=error.message;process.exitCode=1}
finally{
  await browser?.close();if(server.exitCode===null){const closed=new Promise(resolve=>server.once("close",resolve));server.kill();await Promise.race([closed,delay(3000)])}
  report.finishedAt=new Date().toISOString();report.passed=report.tests.length===9&&report.tests.every(t=>t.passed)&&report.errors.length===0;
  if(!report.passed)process.exitCode=1;await fs.writeFile(path.join(folder,"controlled-report.json"),JSON.stringify(report,null,2));console.log("Laporan: "+path.join(folder,"controlled-report.json"));
}
