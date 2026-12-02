import Refresh from "@/components/Refresh";
import {jobs,owner} from "@/lib/server";
import {SavedJobs} from "@/components/JobLibrary";
export default async function Page(){const all=await jobs(),p=(await owner())?.profile??{};return <><Refresh/><h1>Lowongan tersimpan</h1><p className="page-intro">Kumpulkan peluang pilihanmu, lalu siapkan langkah berikutnya.</p><SavedJobs jobs={all.filter(j=>j.status!=="draft")} profile={p}/></>}
