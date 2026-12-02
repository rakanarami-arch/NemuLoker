"use client";
import {useId,useRef,useState} from "react";
import {demoLoginEmail,demoSignupEmail} from "@/lib/account-policy.mjs";
import {useClientReady} from "./useClientReady";
type Mode="signup"|"login"|"forgot"|"resend"|"reset";
const titles:Record<Mode,string>={signup:"Buat akun pelamar",login:"Masuk sebagai pelamar",forgot:"Kirim tautan pemulihan",resend:"Kirim ulang verifikasi",reset:"Simpan kata sandi baru"};
function Password({name,label,fresh=false}:{name:string;label:string;fresh?:boolean}){
  const id=useId(),[visible,setVisible]=useState(false);
  return <div className="password-field"><label htmlFor={id}>{label}</label><input id={id} name={name} type={visible?"text":"password"} required minLength={fresh?12:1} maxLength={128} autoComplete={fresh?"new-password":"current-password"}/><button type="button" className="secondary small-btn" aria-controls={id} aria-pressed={visible} onClick={()=>setVisible(value=>!value)}>{visible?"Sembunyikan kata sandi":"Tampilkan kata sandi"}</button></div>;
}
export default function ApplicantAuthForm({mode,token="",demo=false,accountDemo=false}:{mode:Mode;token?:string;demo?:boolean;accountDemo?:boolean}){
  const identifierHint=useId(),identifier=useRef<HTMLInputElement>(null),[identifierError,setIdentifierError]=useState("");
  const ready=useClientReady(),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[done,setDone]=useState(false),[failed,setFailed]=useState(false),status=useRef<HTMLParagraphElement>(null);
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;const data=new FormData(event.currentTarget);setMessage("");setFailed(false);setIdentifierError("");
    let signupIdentity=data.get("email");
    if(accountDemo&&mode==="signup"){try{signupIdentity=demoSignupEmail(String(signupIdentity||""))}catch(error){setIdentifierError(error instanceof Error?error.message:"Periksa nama pengguna demo.");identifier.current?.focus();return}}
    const password=String(data.get("password")??data.get("newPassword")??"");
    if((mode==="signup"||mode==="reset")&&password!==data.get("confirmation")){setMessage("Konfirmasi kata sandi belum sama.");setFailed(true);requestAnimationFrame(()=>status.current?.focus());return}
    setBusy(true);
    try{
      const endpoint={signup:"sign-up/email",login:"sign-in/email",forgot:"request-password-reset",resend:"send-verification-email",reset:"reset-password"}[mode];
      const body=mode==="signup"?{name:data.get("name"),email:signupIdentity,password,consent:data.get("consent")==="on"}:mode==="login"?{email:accountDemo?demoLoginEmail(String(data.get("email")||"")):data.get("email"),password}:mode==="reset"?{token,newPassword:password}:{email:accountDemo?demoLoginEmail(String(data.get("email")||"")):data.get("email")};
      const response=await fetch("/api/pelamar-auth/"+endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),result=await response.json();
      if(!response.ok){const known:Record<string,string>={INVALID_EMAIL_OR_PASSWORD:"Email atau kata sandi belum sesuai.",EMAIL_NOT_VERIFIED:"Verifikasi email terlebih dahulu. Gunakan tautan kirim ulang verifikasi jika diperlukan.",INVALID_TOKEN:"Tautan sudah tidak berlaku. Minta tautan pemulihan baru.",PASSWORD_TOO_SHORT:"Gunakan kata sandi minimal 12 karakter.",DEMO_USERNAME_TAKEN:"Nama pengguna demo sudah dipakai. Pilih nama lain atau masuk dengan kata sandi akun tersebut.",INVALID_FORM:accountDemo?"Periksa nama pengguna, kata sandi dan konfirmasi formulir.":"Periksa nama, email, kata sandi dan konfirmasi formulir."};throw Error(known[result.code]||(response.status===429||response.status===503?result.message:"Permintaan belum berhasil. Periksa isian atau minta tautan baru."))}
      if(mode==="login"){location.replace(new URL("/akun",location.origin).href);return}
      setDone(true);setMessage(mode==="reset"?"Kata sandi diperbarui dan sesi lama telah dicabut. Silakan masuk kembali.":result.message||"Periksa pesan yang telah disiapkan.");
    }catch(error){setFailed(true);setMessage(error instanceof Error?error.message:"Koneksi terputus. Coba lagi.")}
    finally{setBusy(false);requestAnimationFrame(()=>status.current?.focus())}
  }
  return <>
    {demo&&<p className="notice">Mode demo lokal: pesan verifikasi dan pemulihan disimpan untuk pengujian, tidak dikirim ke kotak masuk email.</p>}
    {accountDemo&&["signup","login"].includes(mode)&&<div className="notice"><strong>Akun demo untuk mencoba fitur pelamar</strong><p>Gunakan nama pengguna dan data rekaan. Akun demo berlaku tujuh hari dan tidak memverifikasi atau mengirim email. Jika sandi terlupa, buat akun demo baru.</p></div>}
    {!done&&<form onSubmit={submit} aria-busy={busy}><fieldset disabled={busy} className="form-fields">
      {mode==="signup"&&<label>Nama panggilan<input name="name" autoComplete="nickname" required maxLength={100}/></label>}
      {mode!=="reset"&&<label>{accountDemo?(mode==="signup"?"Nama pengguna demo":"Nama pengguna demo atau email pelamar"):"Email pelamar"}<input ref={identifier} aria-describedby={accountDemo&&mode==="signup"?identifierHint:undefined} aria-invalid={identifierError?true:undefined} onChange={()=>setIdentifierError("")} type={accountDemo?"text":"email"} name="email" autoComplete="username" spellCheck={false} required minLength={accountDemo&&mode==="signup"?3:undefined} maxLength={accountDemo&&mode==="signup"?32:191} placeholder={accountDemo?"Contoh: rakan-demo":undefined}/></label>}
      {accountDemo&&mode==="signup"&&<small id={identifierHint} role={identifierError?"alert":undefined}>{identifierError||"Isi nama pengguna, bukan alamat email. Contoh: rakan-demo atau rakan_demo (3-32 karakter)."}</small>}
      {(mode==="signup"||mode==="login")&&<Password name="password" label="Kata sandi" fresh={mode==="signup"}/>}
      {mode==="reset"&&<Password name="newPassword" label="Kata sandi baru" fresh/>}
      {(mode==="signup"||mode==="reset")&&<><small>Gunakan sedikitnya 12 karakter. Kamu dapat menempelkan kata sandi dari pengelola sandi.</small><Password name="confirmation" label="Ulangi kata sandi" fresh/></>}
      {mode==="signup"&&<label><span><input type="checkbox" name="consent" required/> Saya memahami bahwa akun menyimpan identitas akun, simpanan, dan catatan lamaran hingga saya menghapusnya atau masa akun demo berakhir. Profil dan CV bersifat sementara selama 24 jam. <a href="/bantuan#privasi">Baca penggunaan data</a>.</span></label>}
      <button type="submit" disabled={!ready}>{busy?"Memproses…":titles[mode]}</button>
    </fieldset></form>}
    <p ref={status} tabIndex={-1} role={failed?"alert":"status"} aria-live="polite">{message}</p>
    {done&&<a className="btn" href="/masuk">Kembali ke halaman masuk</a>}
    {mode==="login"&&!accountDemo&&<p><a href="/lupa-sandi">Lupa kata sandi?</a>{" · "}<a href="/verifikasi-email">Kirim ulang verifikasi</a></p>}
  </>;
}
