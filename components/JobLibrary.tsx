"use client";
import {useId,useMemo,useState,useSyncExternalStore} from "react";
import Icon from "./Icon";
import JobCard from "./JobCard";
import {useLibrary} from "./LibraryProvider";
import {journalStatuses,type JournalStatus} from "@/lib/library-data";
import type {Job,Profile} from "@/lib/domain";

const legacyEvent="nemu-library-legacy";
function subscribe(listener:()=>void){window.addEventListener(legacyEvent,listener);window.addEventListener("storage",listener);return()=>{window.removeEventListener(legacyEvent,listener);window.removeEventListener("storage",listener)}}
function legacySnapshot(){try{return JSON.stringify([sessionStorage.getItem("nemu-saved"),sessionStorage.getItem("nemu-journey")])}catch{return "[null,null]"}}
type Legacy={id:string;date:string;status?:string};
function legacyRows(raw:string|null):Legacy[]{if(!raw)return [];const value:unknown=JSON.parse(raw);if(!Array.isArray(value)||value.some(row=>!row||typeof row.id!=="string"||typeof row.date!=="string"))throw Error("Data lama belum terbaca. Salinan di browser tetap dipertahankan.");return value}
function LibraryNotice(){
  const {state,loading,busy,error,refresh,mutate}=useLibrary();const [message,setMessage]=useState("");
  const raw=useSyncExternalStore(subscribe,legacySnapshot,()=>"[null,null]");
  const legacy=useMemo(()=>{try{const [saved,journey]=JSON.parse(raw);return {rawSaved:saved,rawJourney:journey,saved:legacyRows(saved),journey:legacyRows(journey),error:""}}catch(error){return {saved:[],journey:[],rawSaved:null,rawJourney:null,error:error instanceof Error?error.message:"Data lama belum terbaca."}}},[raw]);
  async function migrate(){
    setMessage("");
    try{
      const result=await mutate({action:"import",saved:legacy.saved.map(({id,date})=>({id,date})),journey:legacy.journey.map(row=>({id:row.id,date:row.date,status:row.status??"Disiapkan"}))});
      // Remove only acknowledged IDs, and only if no newer browser data exists.
      for(const [key,before,entries,accepted] of [["nemu-saved",legacy.rawSaved,legacy.saved,result.acceptedSaved],["nemu-journey",legacy.rawJourney,legacy.journey,result.acceptedJourney]] as const){
        if(sessionStorage.getItem(key)!==before)continue;
        const left=entries.filter(row=>!accepted.includes(row.id));if(left.length)sessionStorage.setItem(key,JSON.stringify(left));else sessionStorage.removeItem(key);
      }
      window.dispatchEvent(new Event(legacyEvent));setMessage(result.skipped?"Data yang tersedia sudah dipindahkan. Lowongan yang tidak tersedia tetap disimpan dalam salinan lama di tab ini.":"Data lama sudah dipindahkan ke simpanan sesi ini.");
    }catch(error){setMessage(error instanceof Error?error.message:"Data lama belum dipindahkan; salinan browser tetap tersedia.")}
  }
  return <div className="notice">
    <p>{loading?"Memuat simpanan…":state.active?`Simpanan mengikuti sesi pelamar sampai ${new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}).format(new Date(state.expiresAt!))} WIB. Kamu dapat membuka kembali tab selama sesi ini aktif. Menghapus profil juga menghapus simpanan dan catatan.`:"Buka Profil saya untuk memulai sesi 24 jam. Simpanan dan catatan hanya dapat diakses melalui sesi browser yang sama."} <a href="/profil">Profil saya</a></p>
    {error&&<p role="alert">{error} <button type="button" onClick={()=>void refresh()} disabled={loading||busy}>Coba muat simpanan</button></p>}
    {legacy.error&&<p role="status">{legacy.error}</p>}
    {(legacy.saved.length>0||legacy.journey.length>0)&&<><p>Ada {legacy.saved.length} simpanan dan {legacy.journey.length} catatan lama di tab ini. Pindahkan jika data tersebut milikmu. Catatan yang sudah ada di server akan dipertahankan.</p><button type="button" className="secondary" disabled={loading||busy||!state.active} onClick={migrate}>Pindahkan data lama dari tab ini</button></>}
    <p role="status">{message}</p>
  </div>;
}
export function SaveButton({id}:{id:string}){
  const errorId=useId();
  const {state,loading,busy,mutate}=useLibrary();const [error,setError]=useState("");const selected=state.saved.some(row=>row.id===id);
  return <><button type="button" disabled={loading||busy} className="icon-button save-button" aria-label={selected?"Hapus lowongan dari simpanan":"Simpan lowongan"} aria-describedby={error?errorId:undefined} aria-pressed={!loading&&selected} onClick={async()=>{try{setError("");await mutate({action:"save",id,saved:!selected})}catch(error){setError(error instanceof Error?error.message:"Lowongan belum tersimpan.")}}}><Icon name="bookmark"/></button>{error&&<small id={errorId} className="save-feedback" role="status">{error} <a href="/tersimpan">Buka simpanan</a></small>}</>;
}
export function RecordJourney({id}:{id:string}){
  const {loading,busy,mutate}=useLibrary();const [message,setMessage]=useState("");
  return <div className="actions"><button type="button" disabled={loading||busy} className="secondary" onClick={async()=>{try{await mutate({action:"record",id});setMessage("Posisi ditambahkan ke catatan lamaranmu.")}catch(error){setMessage(error instanceof Error?error.message:"Catatan belum tersimpan.")}}}>Catat di lamaran saya</button><span role="status">{message}</span></div>;
}
export function SavedJobs({jobs,profile}:{jobs:Job[];profile:Profile}){
  const {state,loading,error}=useLibrary();const [search,setSearch]=useState(""),[kind,setKind]=useState(""),[sort,setSort]=useState("new");
  const all=state.saved.map(entry=>({...entry,job:jobs.find(job=>job.id===entry.id)}));
  const found=all.filter(entry=>(!kind||entry.job?.kind===kind)&&`${entry.job?.title??"Lowongan tidak tersedia"} ${entry.job?.company??""}`.toLocaleLowerCase("id").includes(search.toLocaleLowerCase("id")));
  if(sort==="title")found.sort((a,b)=>(a.job?.title??"").localeCompare(b.job?.title??"","id"));
  return <><LibraryNotice/><div className="ai-banner page-heading"><div><h2>{loading?"Memuat peluang pilihanmu…":`${all.length} peluang untuk langkah berikutnya`}</h2><p>Lowongan pilihanmu tersimpan selama sesi pelamar aktif.</p></div><a className="btn" href="/lowongan">Jelajahi lowongan</a></div><div className="saved-toolbar"><input name="q" autoComplete="off" aria-label="Cari lowongan tersimpan" placeholder="Cari posisi atau perusahaan tersimpan…" value={search} onChange={event=>setSearch(event.target.value)}/><select name="sort" aria-label="Urutan lowongan tersimpan" value={sort} onChange={event=>setSort(event.target.value)}><option value="new">Terakhir disimpan</option><option value="title">Nama posisi</option></select></div><div className="category-pills">{[["","Semua"],["Paruh waktu","Paruh waktu"],["Magang","Magang"]].map(([value,label])=><button key={value} className={kind===value?"active":""} aria-pressed={kind===value} onClick={()=>setKind(value)}>{label} ({loading?"…":all.filter(entry=>!value||entry.job?.kind===value).length})</button>)}</div>{!loading&&!error&&(found.length?<div className="cards">{found.map(entry=>entry.job?<JobCard j={entry.job} p={profile} key={entry.id}/>:<article className="panel" key={entry.id}><h2>Lowongan tidak tersedia</h2><p>Posisi ini tidak lagi tersedia dalam katalog.</p><SaveButton id={entry.id}/></article>)}</div>:<div className="empty-state"><Icon name="bookmark" size={35}/><h2>{all.length?"Tidak ada simpanan yang cocok":"Peluang pilihanmu dimulai di sini"}</h2><p>{all.length?"Coba kata kunci lain atau pilih semua jenis peluang.":"Tekan ikon simpan pada kartu lowongan untuk mengumpulkannya di sini."}</p><a className="btn" href="/lowongan">Cari lowongan</a></div>)}</>;
}
export function ApplicationJournal({jobs}:{jobs:Job[]}){
  const {state,loading,busy,error,mutate}=useLibrary();const [filter,setFilter]=useState(""),[message,setMessage]=useState("");
  const entries=state.journey,found=entries.map(entry=>({...entry,job:jobs.find(job=>job.id===entry.id)})).filter(entry=>!filter||entry.status===filter);
  async function change(id:string,status?:JournalStatus){try{await mutate(status?{action:"status",id,status}:{action:"remove",id});setMessage(status?"Status catatan diperbarui.":"Catatan dihapus.")}catch(error){setMessage(error instanceof Error?error.message:"Catatan belum dapat disimpan.")}}
  return <><LibraryNotice/><div className="stats-grid">{[["Total catatan",entries.length],["Dikirim",entries.filter(entry=>entry.status==="Dikirim").length],["Ditinjau",entries.filter(entry=>entry.status==="Ditinjau").length],["Wawancara",entries.filter(entry=>entry.status==="Wawancara").length]].map(([label,count])=><div className="stat-card" key={label}><span>{label}</span><strong>{loading?"…":count}</strong><small>Catatan pribadi kamu</small></div>)}</div><div className="notice"><p>Perbarui status lamaranmu secara manual. Membuka kanal demo belum mengirim lamaran ke perusahaan.</p></div><div className="category-pills">{["",...journalStatuses].map(status=><button className={filter===status?"active":""} key={status} aria-pressed={filter===status} onClick={()=>setFilter(status)}>{status||"Semua"} ({loading?"…":entries.filter(entry=>!status||entry.status===status).length})</button>)}</div><p role="status" className="form-status">{message}</p>{!loading&&!error&&(found.length?found.map(entry=><article className="panel journey-row" key={entry.id}><div className="journey-info"><span className="company-avatar">{entry.job?.company.slice(0,1)??"?"}</span><div><small>{entry.job?.company??"Katalog diperbarui"}</small><h2>{entry.job?.title??"Lowongan tidak tersedia"}</h2><p>{entry.job?.city??""} · Dicatat {new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeZone:"Asia/Jakarta"}).format(new Date(entry.date))}</p></div></div><select name="status" disabled={busy} aria-label={"Status catatan "+(entry.job?.title??"lowongan tidak tersedia")} value={entry.status??"Disiapkan"} onChange={event=>void change(entry.id,event.target.value as JournalStatus)}>{journalStatuses.map(status=><option key={status}>{status}</option>)}</select>{entry.job&&<a className="btn secondary" href={"/lowongan/"+entry.id}>Lihat lowongan</a>}<button type="button" disabled={busy} className="icon-button" aria-label={"Hapus catatan "+(entry.job?.title??"lowongan tidak tersedia")} onClick={()=>{if(window.confirm("Hapus catatan lamaran ini?"))void change(entry.id)}}><Icon name="close"/></button></article>):<div className="empty-state"><Icon name="file" size={35}/><h2>{entries.length?"Belum ada catatan dengan status ini":"Mulai perjalanan lamaranmu"}</h2><p>Buka detail lowongan dan pilih “Catat di lamaran saya” untuk menyiapkan langkah berikutnya.</p><a href="/lowongan" className="btn">Jelajahi lowongan</a></div>)}</>;
}
