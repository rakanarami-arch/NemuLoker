import {redirect} from "next/navigation";
import {applicant} from "@/lib/server";
import ApplicantAuthPage from "@/components/ApplicantAuthPage";
export default async function Page({searchParams}:{searchParams:Promise<{terverifikasi?:string;error?:string}>}){
  if(await applicant().catch(()=>null))redirect("/akun");const params=await searchParams;
  return <ApplicantAuthPage mode="login" notice={params.error?"Tautan verifikasi belum berlaku. Minta tautan baru melalui kirim ulang verifikasi.":params.terverifikasi?"Email telah diverifikasi. Silakan masuk.":""}/>;
}
