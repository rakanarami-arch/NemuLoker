import {Brand} from "./AppShell";
import ApplicantAuthForm from "./ApplicantAuthForm";
import GuestChoice from "./GuestChoice";
import {demoAccountsEnabled} from "@/lib/account-policy.mjs";
import {mailMode} from "@/runtime/account-mail.mjs";
type Mode="signup"|"login"|"forgot"|"resend"|"reset";
const copy:Record<Mode,{title:string;intro:string}>={
  signup:{title:"Langkah berikutnya, tersimpan untukmu",intro:"Buat akun untuk membuka kembali simpanan dan catatan lamaranmu di perangkat lain."},
  login:{title:"Selamat datang kembali",intro:"Masuk untuk melanjutkan simpanan dan perjalanan lamaranmu."},
  forgot:{title:"Lupa kata sandi?",intro:"Masukkan email akun pelamar. Kami akan menyiapkan tautan pemulihan jika email tersebut sesuai."},
  resend:{title:"Verifikasi email pelamar",intro:"Masukkan email yang kamu pakai saat mendaftar untuk meminta tautan verifikasi baru."},
  reset:{title:"Buat kata sandi baru",intro:"Setelah berhasil, semua sesi akun sebelumnya akan dicabut. Masuk kembali dengan kata sandi baru."},
};
export default function ApplicantAuthPage({mode,token="",notice=""}:{mode:Mode;token?:string;notice?:string}){
  const emailMode=mailMode(),accountDemo=demoAccountsEnabled()&&emailMode==="disabled",requiresEmail=["signup","forgot","resend"].includes(mode),unavailable=requiresEmail&&emailMode==="disabled"&&!(mode==="signup"&&accountDemo);
  return <section className="auth-card"><Brand/><h1>{copy[mode].title}</h1><p className="intro">{copy[mode].intro}</p>
    {notice&&<p role="status">{notice}</p>}
    {unavailable?<div className="notice" role="status"><h2>Email akun belum aktif di demo online</h2><p>Pendaftaran dan pemulihan kata sandi memerlukan email verifikasi. Kamu bisa lanjut sebagai tamu untuk mencari lowongan, menyiapkan profil, dan memakai fitur CV.</p></div>:<ApplicantAuthForm mode={mode} token={token} demo={emailMode==="local"} accountDemo={accountDemo}/>}
    <div className="auth-bottom"><p>{mode==="signup"?<>Sudah punya akun? <a href="/masuk">Masuk sebagai pelamar</a></>:<>Belum punya akun? <a href="/daftar">Daftar akun pelamar</a></>}</p><GuestChoice/><p>Kurator katalog? <a href="/admin">Masuk admin</a></p></div>
  </section>;
}
