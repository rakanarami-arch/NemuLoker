import fs from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";
export function mailMode(){
  const base=new URL(process.env.BETTER_AUTH_URL),local=["localhost","127.0.0.1","[::1]"].includes(base.hostname);
  const mode=process.env.NEMU_MAIL_MODE||(local?"local":"disabled");
  if(mode==="local")return local?"local":"disabled";
  return mode==="resend"&&process.env.RESEND_API_KEY&&process.env.NEMU_MAIL_FROM&&(local||base.protocol==="https:")?"resend":"disabled";
}
export async function sendAccountMail({to,url,kind}){
  const base=new URL(process.env.BETTER_AUTH_URL),link=new URL(url);
  if(link.origin!==base.origin)throw Error("Tujuan tautan email tidak sesuai.");
  const message={to,subject:kind==="verify"?"Verifikasi email akun NemuLoker":"Atur ulang kata sandi NemuLoker",text:`${kind==="verify"?"Konfirmasikan email akun pelamar melalui tautan ini. Berlaku 1 jam.":"Atur ulang kata sandi melalui tautan ini. Berlaku 30 menit dan hanya dapat digunakan sekali."}\n\n${url}\n\nJika kamu tidak meminta pesan ini, abaikan pesan ini.`,kind,url,createdAt:new Date().toISOString()};
  const mode=mailMode();
  if(mode==="local"){
    const folder=path.resolve(process.env.NEMU_MAIL_OUTBOX||path.join(process.cwd(),".env.account-mail"));await fs.mkdir(folder,{recursive:true});
    await fs.writeFile(path.join(folder,Date.now()+"-"+randomUUID()+".json"),JSON.stringify(message,null,2),{flag:"wx",mode:0o600});return;
  }
  if(mode!=="resend")throw Error("Layanan email akun belum dikonfigurasi.");
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.NEMU_MAIL_FROM,to:[to],subject:message.subject,text:message.text}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error("Layanan email belum menerima pesan. Coba kirim ulang nanti.");
}
