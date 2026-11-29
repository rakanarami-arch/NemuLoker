import {applicant} from "@/lib/server";
import ApplicantAuthPage from "@/components/ApplicantAuthPage";
import {redirect} from "next/navigation";
export default async function Page(){if(await applicant().catch(()=>null))redirect("/akun");return <ApplicantAuthPage mode="signup"/>}
