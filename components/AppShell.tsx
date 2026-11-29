"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Icon from "./Icon";

export function Brand() {
  return <Link href="/" className="brand" aria-label="NemuLoker, halaman awal"><span className="brand-mark">NL</span><span>Nemu<span className="brand-green">Loker</span></span></Link>;
}
const mainLinks = [["/beranda", "Beranda", "home"], ["/lowongan", "Cari lowongan", "work"], ["/tersimpan", "Lowongan tersimpan", "bookmark"], ["/lamaran", "Lamaran saya", "file"], ["/profil", "Profil & CV saya", "user"]];
const careerLinks = [["/template-cv", "Template CV", "file"], ["/buat-cv", "Susun CV", "spark"], ["/perbaiki-cv", "Perbaiki CV dengan AI", "spark"], ["/panduan", "Tips karier", "work"]];
const titles: Record<string, string> = { "/beranda": "Beranda", "/lowongan": "Cari lowongan", "/tersimpan": "Lowongan tersimpan", "/lamaran": "Lamaran saya", "/profil": "Profil saya", "/template-cv": "Template CV", "/buat-cv": "Susun CV", "/perbaiki-cv": "Perbaiki CV dengan AI", "/admin": "Ruang admin", "/akun":"Akun pelamar", "/panduan": "Tips karier", "/bantuan": "Pusat bantuan" };
export default function AppShell({ children, first, accountName=null }: { children: React.ReactNode; first: string; accountName?:string|null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const closeMenu = () => { setOpen(false); menu.current?.focus(); };
  useEffect(() => { if (open) document.querySelector<HTMLButtonElement>(".drawer-close")?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const mobile = window.matchMedia("(max-width: 850px)");
    const closeOnDesktop = () => {
      if (mobile.matches) return;
      setOpen(false);
      const visibleLink = document.querySelector<HTMLAnchorElement>('#sidebar a[aria-current="page"]')
        ?? document.querySelector<HTMLAnchorElement>("#sidebar a");
      visibleLink?.focus();
    };
    mobile.addEventListener("change", closeOnDesktop);
    return () => mobile.removeEventListener("change", closeOnDesktop);
  }, [open]);
  function drawerKeys(e: React.KeyboardEvent<HTMLElement>) {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); closeMenu(); return; }
    if (e.key !== "Tab") return;
    const controls = [...e.currentTarget.querySelectorAll<HTMLElement>("a[href],button:not([disabled])")].filter(node => node.offsetParent !== null);
    const first = controls[0], last = controls[controls.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  }
  const marketing = ["/", "/masuk", "/daftar", "/lupa-sandi", "/verifikasi-email", "/atur-ulang-sandi"].includes(pathname);
  const title = pathname.startsWith("/lowongan/") ? "Detail lowongan" : titles[pathname] ?? "NemuLoker";
  const navGroup = (links: string[][]) => links.map(([href, text, icon]) => <Link onClick={() => setOpen(false)} className={pathname === href || (href === "/lowongan" && pathname.startsWith("/lowongan/")) ? "active" : ""} aria-current={pathname === href ? "page" : undefined} href={href} key={href}><Icon name={icon}/>{text}</Link>);
  return <div className={marketing ? "marketing-shell" : "dashboard-shell"}>
    <a className="skip" href="#utama">Lewati navigasi</a>
    {marketing ? <header className="marketing-header"><Brand/><nav aria-label="Navigasi utama"><Link href="/beranda">Beranda</Link><Link href="/lowongan">Cari lowongan</Link><Link href="/profil">Profil saya</Link><Link href="/template-cv">Template CV</Link></nav>{accountName?<Link href="/akun" className="btn small-btn">Akun saya</Link>:<><Link href="/masuk" className="btn secondary small-btn">Masuk</Link><Link href="/daftar" className="btn small-btn">Daftar akun</Link></>}</header> : <>
      {open && <button className="drawer-overlay" aria-label="Tutup menu navigasi" onClick={closeMenu}/>}
      <aside onKeyDown={drawerKeys} role={open ? "dialog" : undefined} aria-modal={open || undefined} aria-label="Menu navigasi" className={"sidebar" + (open ? " is-open" : "")} id="sidebar"><div className="sidebar-brand"><Brand/><button className="icon-button drawer-close" aria-label="Tutup menu" onClick={closeMenu}><Icon name="close"/></button></div><nav aria-label="Navigasi utama"><p className="nav-label">Menu utama</p>{navGroup(mainLinks)}<p className="nav-label career-label">Karier saya</p>{navGroup(careerLinks)}</nav><div className="sidebar-bottom"><div className="sidebar-prompt"><strong>Karier hebat dimulai dari profil yang lengkap.</strong><p>Kenali peluang yang sesuai dengan pendidikan dan waktu luangmu.</p><Link href="/profil" className="btn" onClick={() => setOpen(false)}>Buka profil saya</Link></div><nav aria-label="Navigasi tambahan">{navGroup([["/admin", "Ruang admin", "settings"], ["/bantuan", "Pusat bantuan", "help"]])}</nav></div></aside>
      <header className="topbar"><div className="topbar-heading"><button ref={menu} className="icon-button menu-toggle" aria-label="Buka menu navigasi" aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(!open)}><Icon name="menu"/></button><strong>{title}</strong><span className="topbar-subtitle">Langkah kecil menuju karier impianmu.</span></div><div className="topbar-account"><Link href="/bantuan" className="icon-button" aria-label="Pusat bantuan"><Icon name="help"/></Link><Link href={accountName?"/akun":"/masuk"} className="account-link"><span><strong>{accountName?"Halo, "+(first||accountName):"Masuk / Daftar"}</strong><small>{accountName?"Akun pelamar":"Mode tamu"}</small></span><Icon name="arrow" size={17}/></Link></div></header>
    </>}
    <main id="utama" className={marketing ? "marketing-main" : "app-main"}>{children}</main>
    <footer className={marketing ? "marketing-footer" : "app-footer"}><span>© {new Date().getFullYear()} NemuLoker. Temukan peluang, wujudkan potensi.</span><div><span className="demo-note">Katalog demo · Data rekaan</span><Link href="/bantuan#privasi">Privasi & penggunaan</Link><Link href="/admin">Ruang admin</Link></div></footer>
  </div>;
}
