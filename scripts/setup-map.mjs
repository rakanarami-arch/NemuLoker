import { access, copyFile, cp, mkdir, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
export async function copyMapAssets({ packageRoot, vendor }) {
  const metadata=JSON.parse(await readFile(join(packageRoot,"package.json"),"utf8"));
  const [major,minor,patch]=String(metadata.version).split(".").map(Number);
  if(!Number.isInteger(major)||major<6||(major===6&&(minor<4||(minor===4&&patch<1))))
    throw Error("Versi MapLibre belum memuat perbaikan keamanan. Jalankan npm install sebelum menyiapkan peta.");
  const dist=join(packageRoot,"dist");
  // Resolve the package metadata: version 6 has no CommonJS root export.
  // Check required assets before replacing files from a previous installation.
  for(const filename of ["maplibre-gl.mjs","maplibre-gl.css"])
    await access(join(dist,filename));
  await access(join(packageRoot,"LICENSE.txt"));
  await mkdir(vendor, { recursive: true });
  await cp(dist,vendor,{recursive:true,filter:source=>!source.endsWith(".map")&&!source.endsWith(".ts")});
  await copyFile(join(packageRoot,"LICENSE.txt"),join(vendor,"maplibre-LICENSE.txt"));
  // Remove the old vulnerable v5 bundle when the new package no longer ships it.
  const hasLegacy=await access(join(dist,"maplibre-gl.js")).then(()=>true,()=>false);
  if(!hasLegacy)await rm(join(vendor,"maplibre-gl.js"),{force:true});
  return metadata.version;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const version=await copyMapAssets({
      packageRoot:dirname(require.resolve("maplibre-gl/package.json")),
      vendor:fileURLToPath(new URL("../public/vendor/",import.meta.url)),
    });
    console.log("Aset MapLibre GL "+version+" siap (ESM dan worker).");
  }catch(error){
    console.error("Aset peta belum dapat disiapkan: "+error.message);
    process.exitCode=1;
  }
}
