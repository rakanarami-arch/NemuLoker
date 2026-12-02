import {z} from "zod";
import {cookies} from "next/headers";
import {runtime as load,sameSite,tx,privateHeaders} from "@/lib/server";
import {mailMode} from "@/runtime/account-mail.mjs";
import {ensureAccountOwner,guestId} from "@/runtime/applicant-data.mjs";
import {permitted} from "@/lib/rate";
import {applicantAccountAllowed,demoAccountsEnabled,isDemoEmail} from "@/lib/account-policy.mjs";
import {createHmac} from "node:crypto";
const email=z.email().max(191).transform(value=>value.trim().toLowerCase());
const password=z.string().min(12).max(128),currentPassword=z.string().min(1).max(128);
const forms={
  "sign-up/email":z.object({name:z.string().trim().min(1).max(100),email,password,consent:z.literal(true)}).strict(),
  "sign-in/email":z.object({email,password:currentPassword}).strict(),
  "request-password-reset":z.object({email}).strict(),"send-verification-email":z.object({email}).strict(),
  "reset-password":z.object({token:z.string().min(16).max(256),newPassword:password}).strict(),
  "change-password":z.object({currentPassword,newPassword:password}).strict(),
  "delete-user":z.object({password:currentPassword,confirmDelete:z.literal(true)}).strict(),"sign-out":z.object({}).strict(),
};
const counts=new Map<string,{count:number;until:number}>();
function throttle(action:string,address:string){
  const key=createHmac("sha256",process.env.BETTER_AUTH_SECRET||"").update(action+":"+address).digest("hex"),now=Date.now();
  if(counts.size>10000)for(const [key,row] of counts)if(row.until<=now)counts.delete(key);
  const current=counts.get(key),row=current&&current.until>now?current:{count:0,until:now+(action==="sign-in/email"?60000:600000)};
  row.count++;counts.set(key,row);return row.count<=(action==="sign-in/email"?10:4);
}
const fail=(message:string,status:number,code?:string)=>Response.json({message,...(code?{code}:{})},{status,headers:privateHeaders});
async function handle(req:Request){
  const original=new URL(req.url),action=original.pathname.replace("/api/pelamar-auth/","");
  const isVerify=action==="verify-email",isResetCallback=/^reset-password\/[a-zA-Z0-9_-]{16,256}$/.test(action);
  if(req.method==="GET"&&!isVerify&&!isResetCallback&&action!=="get-session")return fail("Halaman tidak tersedia.",404);
  if(req.method==="POST"&&!(action in forms))return fail("Tindakan tidak tersedia.",404);
  if(req.method==="POST"&&!sameSite(req))return fail("Asal permintaan tidak sesuai.",403);
  if(!permitted("account-auth",120))return fail("Terlalu banyak permintaan. Tunggu sebentar.",429);
  try{
    let body:Record<string,any>={};let demoSignup=false;
    if(req.method==="POST"){
      if(!req.headers.get("content-type")?.startsWith("application/json"))return fail("Format permintaan tidak sesuai.",415);
      const reader=req.body?.getReader();if(!reader)return fail("Formulir kosong.",400);let size=0;const chunks:Uint8Array[]=[];
      for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();return fail("Formulir terlalu besar.",413)}chunks.push(value)}
      const schema=forms[action as keyof typeof forms],parsed=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      if(!parsed.success)return fail("Periksa nama, email, kata sandi dan konfirmasi formulir.",400,"INVALID_FORM");body=parsed.data;
      if(body.email&&!throttle(action,body.email))return fail("Terlalu banyak percobaan untuk email ini. Coba lagi beberapa menit lagi.",429);
      demoSignup=action==="sign-up/email"&&demoAccountsEnabled()&&isDemoEmail(body.email);
      if(body.email&&isDemoEmail(body.email)&&!demoAccountsEnabled())return fail("Mode akun demo belum diaktifkan.",403);
      if(["request-password-reset","send-verification-email"].includes(action)&&isDemoEmail(body.email))return fail("Akun demo tidak memakai email. Gunakan akun demo baru jika sandi terlupa.",400);
      if(["sign-up/email","request-password-reset","send-verification-email"].includes(action)&&mailMode()==="disabled"&&!demoSignup)return fail("Layanan email akun belum dikonfigurasi. Gunakan nama pengguna demo atau lanjut sebagai tamu.",503);
    }
    const {applicantAuth}=await load("applicant-auth"),database=await load("database");
    const current=await applicantAuth.api.getSession({headers:req.headers});
    if(action==="get-session")return Response.json(applicantAccountAllowed(current?.user)?{user:{name:current.user.name,email:current.user.email}}:null,{headers:privateHeaders});
    if(["change-password","delete-user"].includes(action)&&(!applicantAccountAllowed(current?.user)))return fail("Masuk sebagai pelamar terlebih dahulu.",401);
    if(action==="reset-password"){
      const [record]=await database.db.rows("SELECT u.role FROM verification v JOIN user u ON u.id=v.value WHERE v.identifier=? AND v.expiresAt>UTC_TIMESTAMP(3)",["reset-password:"+body.token]);
      if(record?.role!=="applicant")return fail("Tautan tidak valid atau sudah berakhir. Minta tautan baru.",400);
    }
    const url=new URL(req.url),origin=process.env.BETTER_AUTH_URL!;
    if(isVerify)url.searchParams.set("callbackURL",new URL("/masuk?terverifikasi=1",origin).href);
    if(isResetCallback)url.searchParams.set("callbackURL",new URL("/atur-ulang-sandi",origin).href);
    if(action==="sign-up/email"){delete body.consent;body.callbackURL=new URL("/masuk?terverifikasi=1",origin).href}
    if(action==="send-verification-email")body.callbackURL=new URL("/masuk?terverifikasi=1",origin).href;
    if(action==="request-password-reset")body.redirectTo=new URL("/atur-ulang-sandi",origin).href;
    if(action==="change-password")body.revokeOtherSessions=true;
    if(action==="delete-user")delete body.confirmDelete;
    const response:Response=await applicantAuth.handler(new Request(url,{method:req.method,headers:req.headers,...(req.method==="POST"?{body:JSON.stringify(body)}:{})}));
    if(action==="sign-up/email"&&response.ok){
      const created=await response.clone().json();
      const consentSaved=await database.db.run("INSERT INTO applicant_consents (userId,policyVersion,acceptedAt) SELECT id,?,UTC_TIMESTAMP(3) FROM user WHERE id=? AND email=? AND role='applicant' ON DUPLICATE KEY UPDATE userId=VALUES(userId)",[demoSignup?"account-demo-v1-seven-days":"account-v1-profile24",created.user.id,body.email]);
      if(demoSignup&&Number(consentSaved)===0)return fail("Nama pengguna demo sudah dipakai. Pilih nama lain atau masuk dengan kata sandi akun tersebut.",409,"DEMO_USERNAME_TAKEN");
    }
    if(action==="sign-in/email"&&response.ok){
      const headers=new Headers(req.headers),issued=response.headers.getSetCookie().map(row=>row.split(";")[0]);headers.set("cookie",issued.join("; "));
      const session=await applicantAuth.api.getSession({headers});if(!session||session.user.role!=="applicant")throw Error("Session unavailable");
      await tx(s=>ensureAccountOwner(s,session.user.id));
    }
    if(["sign-out","delete-user"].includes(action)&&response.ok){
      const id=guestId((await cookies()).get("nemu_pelamar")?.value);
      if(id)await database.db.run("DELETE FROM search_sessions WHERE id=? AND userId IS NULL",[id]);
      response.headers.append("Set-Cookie","nemu_pelamar=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax"+(origin.startsWith("https:")?"; Secure":""));
    }
    response.headers.set("Cache-Control","private, no-store");response.headers.set("Referrer-Policy","no-referrer");
    if(["sign-in/email","change-password","delete-user","sign-out"].includes(action)&&response.ok){
      const headers=new Headers(response.headers);headers.delete("content-length");
      return Response.json({ok:true},{headers});
    }
    const delivery=mailMode()==="local"?"Pada demo lokal, pesan tidak dikirim ke kotak masuk email.":"Periksa kotak masuk dan folder spam.";
    if(demoSignup&&response.ok)return Response.json({message:"Akun demo siap. Masuk dengan nama pengguna demo dan kata sandimu. Gunakan data rekaan; akun demo berlaku tujuh hari."},{headers:privateHeaders});
    if(action==="sign-up/email"&&response.ok)return Response.json({message:"Jika pendaftaran dapat dilanjutkan, pesan verifikasi sudah disiapkan. "+delivery},{headers:privateHeaders});
    if(["request-password-reset","send-verification-email"].includes(action)&&response.status<500)return Response.json({message:"Jika email sesuai dengan akun pelamar, pesan akan disiapkan. "+delivery},{headers:privateHeaders});
    return response;
  }catch{return fail("Autentikasi belum dapat diselesaikan. Coba lagi atau lanjut sebagai tamu.",503)}
}
export {handle as GET,handle as POST};
