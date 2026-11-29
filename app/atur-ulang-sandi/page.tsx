import ApplicantAuthPage from "@/components/ApplicantAuthPage";
export const metadata={referrer:"no-referrer"};
export default async function Page({searchParams}:{searchParams:Promise<{token?:string;error?:string}>}){
  const params=await searchParams;
  if(!params.token||params.error)return <section className="auth-card"><h1>Tautan pemulihan tidak berlaku</h1><p>Minta tautan baru untuk memperbarui kata sandi.</p><a href="/lupa-sandi">Minta tautan pemulihan baru</a></section>;
  return <ApplicantAuthPage mode="reset" token={params.token}/>;
}
