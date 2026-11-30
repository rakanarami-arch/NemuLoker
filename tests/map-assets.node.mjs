import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { copyMapAssets } from "../scripts/setup-map.mjs";

async function fixture(action){
  const parent=process.cwd(),root=await fs.mkdtemp(path.join(parent,".env.map-assets-test-"));
  const packageRoot=path.join(root,"package"),vendor=path.join(root,"public","vendor");
  try{
    await fs.mkdir(path.join(packageRoot,"dist"),{recursive:true});
    await fs.mkdir(vendor,{recursive:true});
    await fs.writeFile(path.join(packageRoot,"package.json"),JSON.stringify({name:"maplibre-gl",version:"6.20.0",type:"module",exports:{".":{import:"./dist/maplibre-gl.mjs"},"./package.json":"./package.json"}}));
    for(const [name,content]of Object.entries({"maplibre-gl.mjs":"export class Map {}\nexport class Marker {}\nexport class NavigationControl {}", "maplibre-gl.css":".maplibregl-map{}", "maplibre-gl-csp-worker.mjs":"self.onmessage=()=>{}", "maplibre-gl.mjs.map":"{}", "maplibre-gl.d.ts":"export class Map {}"}))await fs.writeFile(path.join(packageRoot,"dist",name),content);
    await fs.writeFile(path.join(packageRoot,"LICENSE.txt"),"fixture license");
    await fs.writeFile(path.join(vendor,"maplibre-gl.js"),"old vulnerable bundle");
    await action({packageRoot,vendor});
  }finally{
    // Only remove the temporary fixture generated under this exact project directory.
    assert.equal(path.dirname(path.resolve(root)),path.resolve(parent));
    assert.ok(path.basename(root).startsWith(".env.map-assets-test-"));
    await fs.rm(root,{recursive:true,force:true});
  }
}

test("ESM-only package assets include worker and license; obsolete v5 bundle and source maps are absent",()=>fixture(async options=>{
  assert.equal(await copyMapAssets(options),"6.20.0");
  for(const name of ["maplibre-gl.mjs","maplibre-gl.css","maplibre-gl-csp-worker.mjs","maplibre-LICENSE.txt"])await fs.access(path.join(options.vendor,name));
  for(const name of ["maplibre-gl.js","maplibre-gl.mjs.map","maplibre-gl.d.ts"])await assert.rejects(fs.access(path.join(options.vendor,name)),{code:"ENOENT"});
  const imported=await import((await import("node:url")).pathToFileURL(path.join(options.vendor,"maplibre-gl.mjs")));
  assert.equal(typeof imported.Map,"function");
}));

test("missing required ESM bundle fails before replacing existing assets",()=>fixture(async options=>{
  await fs.unlink(path.join(options.packageRoot,"dist","maplibre-gl.mjs"));
  await assert.rejects(copyMapAssets(options),{code:"ENOENT"});
  assert.equal(await fs.readFile(path.join(options.vendor,"maplibre-gl.js"),"utf8"),"old vulnerable bundle");
}));

test("vulnerable MapLibre version is refused",()=>fixture(async options=>{
  await fs.writeFile(path.join(options.packageRoot,"package.json"),JSON.stringify({version:"5.24.1"}));
  await assert.rejects(copyMapAssets(options),/perbaikan keamanan/);
}));
