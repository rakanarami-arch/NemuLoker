import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {demoLoginEmail} from "../lib/account-policy.mjs";
import {writeDocx} from "../lib/cv-docx.mjs";
const base=new URL(process.argv[2]||"https://nemuloker.onrender.com");
if(base.pathname!=="/"||base.username||base.password||!(base.protocol==="https:"||base.hostname==="127.0.0.1"))throw Error("Gunakan origin aplikasi tanpa path/kredensial.");
const accounts=Array.from({length:2},()=>({email:demoLoginEmail("uji-"+randomBytes(8).toString("hex")),password:randomBytes(24).toString("base64url"),cookie:"",created:false}));
const request=(path,account,options={})=>fetch(new URL(path,base),{...options,headers:{Origin:base.origin,...(account?.cookie?{Cookie:account.cookie}:{}),...options.headers},redirect:"manual",signal:AbortSignal.timeout(45000)});
const auth=(action,account,body)=>request("/api/pelamar-auth/"+action,account,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
async function login(account){
  const response=await auth("sign-in/email",account,{email:account.email,password:account.password});
  assert.equal(response.status,200,"Login akun demo gagal. Pastikan NEMU_DEMO_ACCOUNTS=1 di Render.");
  account.cookie=response.headers.getSetCookie().map(value=>value.split(";")[0]).join("; ");assert.ok(account.cookie);
}
console.log("Uji dua akun demo sintetis. Tidak mengirim email atau memakai akun pelamar/admin milik pengguna.");
try{
  for(const account of accounts){
    const response=await auth("sign-up/email",account,{name:"Penguji Demo Rekaan",email:account.email,password:account.password,consent:true});
    assert.equal(response.status,200,"Pendaftaran demo gagal. Aktifkan NEMU_DEMO_ACCOUNTS=1 dan deploy ulang.");account.created=true;await login(account);
    const state=await request("/api/account-data",account);assert.equal(state.status,200);assert.equal((await state.json()).user.email,account.email);
  }
  console.log("LULUS daftar, login dan pemilik data untuk dua akun demo pada hosting.");
  const [a,b]=accounts,form=new FormData(),bytes=writeDocx(["Pelamar Demo Sintetis","Proyek sekolah rekaan untuk pengujian kepemilikan."]);
  form.set("action","upload");form.set("file",new File([bytes],"uji-demo.docx",{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}));
  assert.equal((await request("/api/profil",a,{method:"POST",body:form})).status,200);
  const owned=await request("/api/profil",a);assert.equal(owned.status,200);assert.ok(Buffer.from(await owned.arrayBuffer()).equals(bytes));
  assert.equal((await request("/api/profil",b)).status,404);assert.equal((await request("/api/profil",null)).status,401);
  console.log("LULUS CV milik akun A tidak dapat diunduh akun B atau pengunjung anonim.");
  const oldPassword=a.password,newPassword=randomBytes(24).toString("base64url");
  const changed=await auth("change-password",a,{currentPassword:a.password,newPassword});assert.equal(changed.status,200);
  const issued=changed.headers.getSetCookie();if(issued.length)a.cookie=issued.map(value=>value.split(";")[0]).join("; ");a.password=newPassword;
  assert.equal((await auth("sign-out",a,{})).status,200);a.cookie="";
  assert.equal((await auth("sign-in/email",a,{email:a.email,password:oldPassword})).status,401);await login(a);
  console.log("LULUS perubahan sandi, logout dan login ulang; sandi lama ditolak.");
  const unchanged=await request("/api/account-data",b);assert.equal((await unchanged.json()).user.email,b.email);
  console.log("LULUS sesi akun B tetap terpisah dari perubahan akun A.");
}finally{
  let failed=false;
  for(const account of accounts.filter(value=>value.created)){
    try{
      if(!account.cookie)await login(account);
      const deleted=await auth("delete-user",account,{password:account.password,confirmDelete:true});assert.equal(deleted.status,200);
      const state=await request("/api/account-data",account);assert.equal((await state.json()).user,null);
    }catch{failed=true}
  }
  if(failed)throw Error("Sebagian fixture demo belum dapat dibersihkan. Akun sintetis mengikuti retensi demo tujuh hari.");
  console.log("LULUS kedua akun demo dan data sintetisnya dihapus setelah pengujian.");
}
