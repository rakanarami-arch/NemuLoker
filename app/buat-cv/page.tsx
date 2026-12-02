import {owner} from "@/lib/server";
import CvBuilder from "@/components/CvBuilder";
import Icon from "@/components/Icon";
export default async function Page(){const s=await owner(),aiEnabled=process.env.NEMU_AI_ENABLED!=="0";return <><a className="back" href="/template-cv"><Icon name="back" size={16}/>Kembali ke template</a><h1>Ceritakan pengalaman. Siapkan langkah berikutnya.</h1><p className="page-intro">{aiEnabled?"Susun draf dari ceritamu, lalu unggah untuk mendapatkan saran AI sesuai posisi.":"Susun draf dari ceritamu dan unduh sebagai DOCX yang dapat kamu edit."}</p><CvBuilder profile={s?.profile??{}} aiEnabled={aiEnabled}/></>}
