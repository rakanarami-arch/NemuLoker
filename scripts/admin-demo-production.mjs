import {existsSync,readFileSync,writeFileSync} from "node:fs";
import {randomBytes} from "node:crypto";
import {parseEnv} from "node:util";
import {productionAdminEnv,createProductionAdmin} from "./admin-production.mjs";
const path=".env.admin-demo.json";
try{
  const source=parseEnv(readFileSync(".env.render-production","utf8"));
  let credentials;
  if(existsSync(path))credentials=JSON.parse(readFileSync(path,"utf8"));
  else{
    credentials={email:"admin-demo-"+randomBytes(4).toString("hex")+"@nemuloker.test",password:"Nemu!"+randomBytes(18).toString("base64url"),status:"pending"};
    writeFileSync(path,JSON.stringify(credentials,null,2)+"\n",{flag:"wx",mode:0o600});
  }
  credentials.status="pending";delete credentials.confirmedAt;
  writeFileSync(path,JSON.stringify(credentials,null,2)+"\n",{mode:0o600});
  const env={...process.env,...productionAdminEnv(source,credentials.email,credentials.password)};
  // Re-running confirms the same password; existing accounts are never reset.
  await createProductionAdmin(env,{ensure:true});
  credentials.status="confirmed";credentials.confirmedAt=new Date().toISOString();
  writeFileSync(path,JSON.stringify(credentials,null,2)+"\n",{mode:0o600});
  console.log("Akun admin dummy sudah dibuat/dikonfirmasi pada TiDB production.");
  console.log("Email admin: "+credentials.email);console.log("Kata sandi: "+credentials.password);
  console.log("Buka https://nemuloker.onrender.com/admin lalu daftarkan autentikator TOTP saat login pertama.");
}catch(error){console.error(error.code==="ENOENT"?"Konfigurasi production privat belum tersedia.":error.message);console.error("Akun belum dinyatakan siap. Kredensial pending tidak dipublikasikan.");process.exitCode=1}
