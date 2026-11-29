import {redirect} from "next/navigation";
import {applicant} from "@/lib/server";
import ApplicantAccount from "@/components/ApplicantAccount";
export default async function Page(){if(!await applicant())redirect("/masuk");return <><h1>Akun pelamar</h1><p className="page-intro">Simpananmu bisa dilanjutkan setelah masuk kembali.</p><ApplicantAccount/></>}
