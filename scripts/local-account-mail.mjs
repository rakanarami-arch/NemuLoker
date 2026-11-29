import fs from "node:fs/promises";
import path from "node:path";
import {mailMode} from "../runtime/account-mail.mjs";
if(mailMode()!=="local")throw Error("Pembaca pesan ini hanya tersedia pada mode demo lokal loopback.");
const email=process.argv[2]?.trim().toLowerCase();if(!email)throw Error("Gunakan npm.cmd run mail:local -- alamat-email-pelamar untuk melihat lokasi pesan pribadimu.");
const folder=path.resolve(process.env.NEMU_MAIL_OUTBOX||path.join(process.cwd(),".env.account-mail")),matches=[];
for(const file of await fs.readdir(folder).catch(()=>[])){
  if(!/^[0-9]+-[a-f0-9-]+\.json$/.test(file))continue;
  const target=path.join(folder,file),message=JSON.parse(await fs.readFile(target,"utf8"));
  if(message.to.toLowerCase()===email)matches.push({createdAt:message.createdAt,kind:message.kind,file:target});
}
matches.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
if(!matches.length)console.log("Belum ada pesan demo untuk email ini.");
else for(const message of matches.slice(0,5)){console.log(message.createdAt+" · "+(message.kind==="verify"?"Verifikasi":"Pemulihan"));console.log(message.file)}
console.log("Buka file JSON tersebut secara lokal dan gunakan nilai url. Tautan tidak dicetak oleh perintah ini.");
