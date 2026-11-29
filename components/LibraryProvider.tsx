"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import {emptyLibrary,type LibraryState} from "@/lib/library-data";

type Receipt={state:LibraryState;acceptedSaved:string[];acceptedJourney:string[];skipped:number};
type Context={state:LibraryState;loading:boolean;busy:boolean;error:string;refresh:()=>Promise<void>;mutate:(change:Record<string,unknown>)=>Promise<Receipt>};
const LibraryContext=createContext<Context|null>(null);
export function useLibrary(){const value=useContext(LibraryContext);if(!value)throw Error("LibraryProvider diperlukan.");return value}
export default function LibraryProvider({children}:{children:React.ReactNode}){
  const pathname=usePathname();
  const [state,setState]=useState(emptyLibrary),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const current=useRef(state),working=useRef(false),reading=useRef(true),epoch=useRef(0),alive=useRef(false),pending=useRef(false);
  const request=useRef<AbortController|null>(null),channel=useRef<BroadcastChannel|null>(null);
  const replace=useCallback((next:LibraryState)=>{current.current=next;setState(next)},[]);
  const abortRead=useCallback(()=>{epoch.current++;request.current?.abort()},[]);
  const refresh=useCallback(async(force=false)=>{
    if(working.current&&!force){pending.current=true;return}
    const ticket=++epoch.current;request.current?.abort();const controller=new AbortController();request.current=controller;
    reading.current=true;setLoading(true);setError("");const timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch("/api/library",{cache:"no-store",signal:controller.signal});
      const data=await response.json();if(!response.ok)throw Error(data.error||"Simpanan belum dapat dimuat.");
      if(alive.current&&ticket===epoch.current)replace(data);
    }catch(error){if(alive.current&&ticket===epoch.current){replace(emptyLibrary);setError(error instanceof Error&&error.name!=="AbortError"?error.message:"Simpanan belum dapat dimuat. Coba lagi.")}}
    finally{clearTimeout(timeout);if(alive.current&&ticket===epoch.current){reading.current=false;setLoading(false)}}
  },[replace]);
  useEffect(()=>{
    alive.current=true;
    const visible=()=>{if(!document.hidden)void refresh()};
    window.addEventListener("pageshow",visible);window.addEventListener("nemu-library-refresh",visible);document.addEventListener("visibilitychange",visible);
    if(typeof BroadcastChannel!=="undefined"){const bus=new BroadcastChannel("nemu-library");bus.onmessage=visible;channel.current=bus}
    return()=>{alive.current=false;abortRead();channel.current?.close();channel.current=null;window.removeEventListener("pageshow",visible);window.removeEventListener("nemu-library-refresh",visible);document.removeEventListener("visibilitychange",visible)};
  },[refresh,abortRead]);
  useEffect(()=>{let cancelled=false;queueMicrotask(()=>{if(!cancelled)void refresh()});return()=>{cancelled=true}},[pathname,refresh]);
  useEffect(()=>{
    if(!state.expiresAt)return;
    const timer=setTimeout(()=>{replace(emptyLibrary);void refresh()},Math.max(0,Date.parse(state.expiresAt)-Date.now()));return()=>clearTimeout(timer);
  },[state.expiresAt,refresh,replace]);
  const mutate=useCallback(async(change:Record<string,unknown>):Promise<Receipt>=>{
    if(working.current||reading.current)throw Error("Tunggu sampai simpanan selesai dimuat atau disimpan.");
    const snapshot=current.current;
    if(!snapshot.active)throw Error("Buka Profil saya untuk memulai sesi sebelum menyimpan lowongan atau catatan.");
    working.current=true;setBusy(true);setError("");epoch.current++;request.current?.abort();
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch("/api/library",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...change,scope:snapshot.scope,revision:snapshot.revision}),signal:controller.signal});
      const data=await response.json();
      if(!response.ok){if(response.status===401)replace(emptyLibrary);else if(response.status===409)await refresh(true);throw Error(data.error||"Perubahan belum tersimpan.")}
      if(alive.current)replace(data.state);channel.current?.postMessage("changed");return data;
    }catch(error){
      // A lost response may follow a successful commit: reload, never replay
      // a toggle/status/import automatically against a newer state.
      if(!(error instanceof Error)||error.name==="AbortError"||error instanceof TypeError){await refresh(true);throw Error("Konfirmasi belum diterima. Periksa simpanan terbaru sebelum mencoba lagi.")}
      throw error;
    }finally{clearTimeout(timeout);working.current=false;if(alive.current){setBusy(false);if(pending.current){pending.current=false;void refresh()}}}
  },[refresh,replace]);
  return <LibraryContext.Provider value={{state,loading,busy,error,refresh,mutate}}>{children}</LibraryContext.Provider>;
}
