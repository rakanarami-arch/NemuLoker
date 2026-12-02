"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {isDemoEmail} from "@/lib/account-policy.mjs";
import GuestChoice from "./GuestChoice";
type Data={user:{name:string;email:string}|null;library?:{scope:string;revision:number};guest?:{scope:string;revision:number;saved:number;journey:number}|null;profileExpiresAt?:string|null};
export default function ApplicantAccount(){
  const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),feedback=useRef<HTMLParagraphElement>(null);
  const refresh=useCallback(async()=>{const response=await fetch("/api/account-data",{cache:"no-store"}),body=await response.json();if(!response.ok)throw Error(body.error||"Akun belum dapat dimuat.");setData(body)},[]);
  useEffect(()=>{let active=true;fetch("/api/account-data",{cache:"no-store"}).then(async response=>{const body=await response.json();if(!response.ok)throw Error(body.error);if(active)setData(body)}).catch(()=>{if(active)setError("Akun belum dapat dimuat. Coba muat ulang halaman.")});return()=>{active=false}},[]);
  async function action(event:React.FormEvent<HTMLFormElement>,kind:"import"|"password"|"delete"){
    event.preventDefault();if(busy)return;const form=event.currentTarget,values=new FormData(form);
    if(kind==="delete"&&!window.confirm("Hapus akun pelamar beserta profil, CV, ulasan, simpanan, seluruh catatan lamaran, dan sesi guest di perangkat ini? Tindakan ini tidak dapat dibatalkan."))return;
    if(kind==="password"&&values.get("newPassword")!==values.get("confirmation")){setError("Konfirmasi kata sandi baru belum sama.");requestAnimationFrame(()=>feedback.current?.focus());return}
    setBusy(true);setError("");setMessage("");
    try{
      const body=kind==="import"?{action:"import-guest",confirm:values.get("confirm")==="on",scope:data!.library!.scope,revision:data!.library!.revision,guestScope:data!.guest!.scope,guestRevision:data!.guest!.revision,includeProfile:values.get("includeProfile")==="on"}:kind==="password"?{currentPassword:values.get("currentPassword"),newPassword:values.get("newPassword")}:{password:values.get("password"),confirmDelete:values.get("confirmDelete")==="on"};
      const response=await fetch(kind==="import"?"/api/account-data":"/api/pelamar-auth/"+(kind==="password"?"change-password":"delete-user"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),result=await response.json();
      if(!response.ok){if(response.status===409)await refresh();throw Error(result.error||"Permintaan belum berhasil. Periksa kata sandi atau muat ulang data akun.")}
      if(kind==="delete"){location.replace(new URL("/masuk?dihapus=1",location.origin).href);return}
      setMessage(kind==="import"?`Dipindahkan: ${result.saved} simpanan dan ${result.journey} catatan. ${result.profileMoved?"Profil dan CV sementara ikut dipindahkan.":"Profil/CV yang sudah ada di akun dipertahankan; data guest lainnya tidak dipindahkan."}`:"Kata sandi diperbarui. Sesi perangkat lain sudah dicabut.");
      form.reset();await refresh();window.dispatchEvent(new Event("nemu-library-refresh"));
      if(typeof BroadcastChannel!=="undefined"){const channel=new BroadcastChannel("nemu-library");channel.postMessage("changed");channel.close()}
    }catch(error){setError(error instanceof Error?error.message:"Koneksi terputus. Coba lagi.")}
    finally{setBusy(false);requestAnimationFrame(()=>feedback.current?.focus())}
  }
  if(!data)return <><p role="status">{error||"Memuat akun…"}</p><a href="/akun">Muat ulang akun</a></>;
  if(!data.user)return <section className="panel"><h2>Sesi akun sudah berakhir</h2><a href="/masuk">Masuk kembali</a><GuestChoice/></section>;
  return <>
    <section className="panel"><h2>{data.user.name}</h2><p>{data.user.email}</p><p>{isDemoEmail(data.user.email)?"Simpanan dan catatan lamaran tersedia selama akun demo aktif, maksimal tujuh hari.":"Simpanan dan catatan lamaran tersimpan sampai kamu menghapusnya atau menghapus akun."} Profil dan CV sementara berlaku 24 jam; akun ini tidak mengirim lamaran secara otomatis.</p><div className="actions"><a className="btn" href="/tersimpan">Buka lowongan tersimpan</a><a className="btn secondary" href="/lamaran">Buka catatan lamaran</a><a href="/profil">Profil dan CV sementara</a></div></section>
    {data.guest&&<section className="panel"><h2>Pindahkan data guest</h2><p>Sesi guest di browser ini memiliki {data.guest.saved} simpanan dan {data.guest.journey} catatan. Data akun yang sudah ada dipertahankan.</p><form onSubmit={event=>void action(event,"import")}><fieldset disabled={busy} className="form-fields"><label><span><input type="checkbox" name="confirm" required/> Data guest ini milik saya dan saya ingin memindahkannya ke akun ini.</span></label><label><span><input type="checkbox" name="includeProfile"/> Sertakan profil dan CV sementara jika akun belum memilikinya. Masa berlakunya mengikuti sisa sesi guest.</span></label><button type="submit">Pindahkan data guest ke akun</button></fieldset></form></section>}
    <p ref={feedback} tabIndex={-1} role={error?"alert":"status"} aria-live="polite">{error||message}</p>
    <details className="panel"><summary>Ubah kata sandi</summary><form onSubmit={event=>void action(event,"password")}><fieldset disabled={busy} className="form-fields"><label>Kata sandi sekarang<input type="password" name="currentPassword" autoComplete="current-password" required maxLength={128}/></label><label>Kata sandi baru<input type="password" name="newPassword" autoComplete="new-password" required minLength={12} maxLength={128}/></label><label>Ulangi kata sandi baru<input type="password" name="confirmation" autoComplete="new-password" required minLength={12} maxLength={128}/></label><button type="submit">Perbarui kata sandi</button></fieldset></form></details>
    <section className="panel"><h2>Keluar dari perangkat ini</h2><p>Data yang sudah ada di akun tetap tersedia setelah kamu masuk kembali. Data guest yang belum dipindahkan akan diakhiri pada perangkat ini.</p><GuestChoice label="Keluar dan lanjut sebagai tamu"/></section>
    <details className="panel"><summary>Hapus akun pelamar</summary><p>Profil, CV, ulasan, simpanan dan catatan akun ini akan dihapus. Masukkan kata sandi untuk mengonfirmasi.</p><form onSubmit={event=>void action(event,"delete")}><fieldset disabled={busy} className="form-fields"><label>Kata sandi akun untuk penghapusan<input type="password" name="password" autoComplete="current-password" required maxLength={128}/></label><label><span><input type="checkbox" name="confirmDelete" required/> Saya memahami seluruh data akun ini akan dihapus.</span></label><button type="submit" className="secondary">Hapus akun beserta seluruh data</button></fieldset></form></details>
  </>;
}
