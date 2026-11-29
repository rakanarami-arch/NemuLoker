import {owner,tx,sameSite,privateHeaders} from "@/lib/server";
import {emptyLibrary} from "@/lib/library-data";
import {libraryInput} from "@/lib/library-input";
import {readLibrary,changeLibrary,LibraryError} from "@/runtime/library.mjs";
const fail=(error:string,status:number)=>Response.json({error},{status,headers:privateHeaders});
export async function GET(){
  try{return await tx(async s=>{const session=await owner(s,true);return Response.json(session?await readLibrary(s,session.id):emptyLibrary,{headers:privateHeaders})})}
  catch{return fail("Simpanan belum dapat dimuat. Coba lagi.",503)}
}
export async function POST(req:Request){
  if(!sameSite(req))return fail("Asal permintaan tidak sesuai.",403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return fail("Format permintaan tidak sesuai.",415);
  const limit=128*1024;
  if(Number(req.headers.get("content-length"))>limit)return fail("Data yang dikirim terlalu besar.",413);
  try{
    const reader=req.body?.getReader();if(!reader)return fail("Permintaan kosong.",400);
    const chunks:Uint8Array[]=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();return fail("Data yang dikirim terlalu besar.",413)}chunks.push(value)}
    const parsed=libraryInput.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    if(!parsed.success)return fail("Periksa lowongan, status, tanggal, dan versi catatan yang dikirim.",400);
    return await tx(async s=>{
      const session=await owner(s,true);if(!session)return fail("Sesi sudah berakhir. Buka Profil saya untuk memulai sesi baru.",401);
      return Response.json(await changeLibrary(s,session.id,parsed.data),{headers:privateHeaders});
    });
  }catch(error){
    if(error instanceof SyntaxError)return fail("Permintaan belum terbaca.",400);
    if(error instanceof LibraryError)return fail(error.message,error.status);
    if(error instanceof Error){
      const failure=error as Error&{code?:string;meta?:{code?:string;driverAdapterError?:{cause?:{originalCode?:string}}}};
      const code=failure.meta?.code??failure.meta?.driverAdapterError?.cause?.originalCode;
      if(failure.code==="P2034"||["1020","1205","1213"].includes(String(code)))return fail("Catatan sedang diubah. Muat ulang dan periksa data terbaru sebelum mencoba lagi.",409);
    }
    return fail("Perubahan belum dapat disimpan. Muat ulang dan periksa catatan sebelum mencoba lagi.",503);
  }
}
