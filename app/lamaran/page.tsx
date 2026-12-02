import Refresh from "@/components/Refresh";
import {jobs} from "@/lib/server";
import {ApplicationJournal} from "@/components/JobLibrary";
export default async function Page(){const all=await jobs();return <><Refresh/><h1>Pantau perjalanan lamaranmu</h1><p className="page-intro">Siapkan dan perbarui catatan lamaranmu dalam satu tempat.</p><ApplicationJournal jobs={all.filter(j=>j.status!=="draft")}/></>}
