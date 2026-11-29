import {z} from "zod";
import {makeDocx,DOCX} from "@/lib/cv-files";
import {sameSite,privateHeaders} from "@/lib/server";
import {permitted} from "@/lib/rate";
export async function POST(req:Request){
  const fail=(error:string,status:number)=>Response.json({error},{status,headers:privateHeaders});
  if(!sameSite(req))return fail("Asal permintaan ditolak.",403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return fail("Kirim isian dalam format JSON.",415);
  if(!permitted("cv-draft",20))return fail("Tunggu sebentar sebelum membuat dokumen lagi.",429);
  const reader=req.body?.getReader();if(!reader)return fail("Isian belum tersedia.",400);
  try{let length=0;const chunks:Uint8Array[]=[];for(;;){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>32000){await reader.cancel();return fail("Ringkas isian CV lalu coba lagi.",413)}chunks.push(value)}
    const {blocks}=z.object({blocks:z.array(z.string().trim().min(1).max(5000)).min(2).max(60)}).strict().parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    const bytes=await makeDocx(blocks);return new Response(new Uint8Array(bytes),{headers:{...privateHeaders,"Content-Type":DOCX,"Content-Disposition":"attachment; filename=CV-draf.docx"}});
  }catch(error){return fail(error instanceof z.ZodError||error instanceof SyntaxError?"Periksa panjang dan isi CV sebelum mencoba lagi.":"Dokumen belum dapat dibuat. Coba lagi.",error instanceof z.ZodError||error instanceof SyntaxError?400:503)}
}
