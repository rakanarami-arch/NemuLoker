import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createInterface } from "node:readline/promises";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { databaseTarget } from "../runtime/database-config.mjs";
import { readSecret } from "./set-tidb-password.mjs";

export function productionAdminEnv(source,email,password){
  const {tidb,tls}=databaseTarget(source);
  if(!tidb||!tls)throw Error("Perintah ini memerlukan database TiDB production dengan TLS terverifikasi.");
  const normalized=email.trim().toLowerCase();
  if(normalized.length>160||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))throw Error("Isi email admin yang valid.");
  if(password.length<14||password.length>128||/[\r\n\0]/.test(password))throw Error("Sandi admin harus 14 sampai 128 karakter dalam satu baris.");
  return {...source,NODE_ENV:"production",LOCAL_MYSQL2_PATH:"",DATABASE_MIGRATION_URL:"",NEMU_ADMIN_EMAIL:normalized,NEMU_ADMIN_PASSWORD:password};
}

export async function createProductionAdmin(env,{ensure=false}={}){
  const result=await new Promise((done,reject)=>{
      const child=spawn(process.execPath,["scripts/admin.mjs",...(ensure?["--ensure"]:[])],{env,windowsHide:true,stdio:["ignore","pipe","pipe"]});
      let output="";for(const stream of [child.stdout,child.stderr])stream.on("data",chunk=>{output=(output+chunk).slice(-16000)});
      child.once("error",()=>reject(Error("Proses pembuatan admin tidak dapat dimulai.")));
      child.once("close",code=>done({code,duplicate:output.includes("NEMU_ADMIN_ERROR:P2002")}));
    });
    if(result.code!==0)throw Error(result.duplicate?"Email sudah terdaftar. Akun dan sandi yang ada tidak diubah.":"Admin belum berhasil dibuat. Periksa koneksi TiDB dan hak akses database.");
  return true;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    if(!process.stdin.isTTY)throw Error("Jalankan langsung di PowerShell interaktif agar sandi disembunyikan.");
    const source=parseEnv(readFileSync(".env.render-production","utf8"));
    const prompt=createInterface({input:process.stdin,output:process.stdout,historySize:0});
    let email;try{email=await prompt.question("Email akun admin TiDB production: ")}finally{prompt.close()}
    const password=await readSecret("Sandi admin baru, 14-128 karakter (disembunyikan): ");
    const confirmation=await readSecret("Ulangi sandi admin (disembunyikan): ");
    if(password!==confirmation)throw Error("Kedua sandi berbeda. Akun belum dibuat.");
    const env={...process.env,...productionAdminEnv(source,email,password)};
    await createProductionAdmin(env);
    console.log("Admin production dibuat. Buka /admin pada situs Render, login, lalu daftarkan autentikator TOTP.");
    console.log("Sandi tidak ditulis ke file, log, atau argumen perintah.");
  }catch(error){console.error(error.code==="ENOENT"?"File privat .env.render-production belum tersedia.":error.message);process.exitCode=1}
}
