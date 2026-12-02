import {isDemoEmail} from "@/lib/account-policy.mjs";
import {redirect} from "next/navigation";
import {applicant} from "@/lib/server";
import ApplicantAccount from "@/components/ApplicantAccount";
export default async function Page(){const session=await applicant();if(!session)redirect("/masuk");return <><h1>Akun pelamar</h1>{isDemoEmail(session.user.email)&&<div className="notice"><strong>Akun demo</strong><p>Akun ini memakai identitas sintetis, berlaku tujuh hari, dan tidak memiliki email terverifikasi. Gunakan data rekaan saat menguji profil dan CV.</p></div>}<p className="page-intro">Simpananmu bisa dilanjutkan setelah masuk kembali.</p><ApplicantAccount/></>}
