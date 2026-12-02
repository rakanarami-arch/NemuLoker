import Refresh from "@/components/Refresh";
import { jobs, owner } from "@/lib/server";
import { publication, eligibility, ageOf } from "@/lib/domain";
import JobCard from "@/components/JobCard";
import Icon from "@/components/Icon";
export default async function Dashboard({searchParams}:{searchParams:Promise<{jenis?:string}>}) {
  const p=(await owner())?.profile??{},all=await jobs(),sp=await searchParams;
  const missingLevel=p.education==="lain"&&!p.level;
  const complete=ageOf(p)!==undefined&&!!p.education&&!missingLevel;
  const active=all.filter(j=>complete?!eligibility(j,p):!publication(j));
  const found=active.filter(j=>!sp.jenis||j.kind===sp.jenis);
  return <><Refresh/><section className="dashboard-hero"><div><p className="eyebrow">Peluang baru, langkah baru</p><h1>Pekerjaan impianmu, selangkah lebih dekat.</h1><p>Jelajahi peluang terkurasi untuk langkah karier pertamamu.</p></div></section><form action="/lowongan" className="search-bar"><label className="search-input"><Icon name="search"/><input name="q" aria-label="Posisi atau perusahaan" placeholder="Posisi, bidang, atau perusahaan…" maxLength={80}/></label><label className="search-input search-location"><Icon name="pin"/><select name="kota" aria-label="Lokasi"><option value="">Semua lokasi</option><option>Kota Bandung</option><option>Kota Cimahi</option></select></label><button>Cari lowongan</button></form><nav className="category-pills" aria-label="Jenis peluang">{[["","Semua peluang"],["Paruh waktu","Paruh waktu"],["Magang","Magang"]].map(([value,label])=><a key={value} className={(sp.jenis??"")===value?"active":""} href={"/beranda"+(value?"?jenis="+encodeURIComponent(value):"")}>{label}</a>)}</nav><div className="sectionhead"><div><h2>Lowongan untuk langkah berikutnya</h2><p className="muted">{found.length} peluang {complete?"sesuai profilmu":"dalam katalog demo"}</p></div><a href="/lowongan">Lihat semua<Icon name="arrow" size={16}/></a></div>{!complete&&<div className="notice"><p>{missingLevel ? "Isi jenjang pendidikan terakhir untuk memeriksa kecocokan sebelum melamar." : "Lengkapi usia dan pendidikan untuk memeriksa kecocokan sebelum melamar."} <a href="/profil">Lengkapi profilmu</a>.</p></div>}<div className="cards">{found.slice(0,6).map(j=><JobCard j={j} p={p} key={j.id}/>)}</div>{!found.length&&<div className="empty-state"><h2>Belum ada peluang yang sesuai</h2><p>Coba jenis peluang lain atau periksa kembali profilmu.</p><a href="/lowongan" className="btn">Cari lowongan</a></div>}</>;
}
