"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {MapJob} from "../lib/map";
import {BASEMAP_URL,fallbackStyle,jobPoints,loadMap} from "../lib/map-client";
import type {MapView,Marker} from "../lib/map-client";
import {watchDevice} from "../lib/map-location";

type Status="loading"|"online"|"fallback"|"partial"|"unavailable";
const messages:Record<Status,string>={
  loading:"Memuat peta…",
  online:"Peta siap.",
  fallback:"Peta tidak dapat dimuat. Titik lowongan tampil tanpa jalan atau bangunan. Alamat dan rute tetap tersedia.",
  partial:"Sebagian peta dasar belum termuat. Titik lowongan dan daftar alamat tetap tersedia.",
  unavailable:"Peta tidak dapat ditampilkan pada perangkat ini. Gunakan daftar alamat atau buka rute Google Maps.",
};
export default function MapCanvas({jobs,selected,onSelect}:{jobs:MapJob[];selected?:string;onSelect:(id:string)=>void}){
  const container=useRef<HTMLDivElement>(null),map=useRef<MapView|null>(null);
  const data=useRef(jobs),selection=useRef(selected),select=useRef(onSelect);
  const marker=useRef<Marker|null>(null),stopWatch=useRef<(()=>void)|undefined>(undefined),watchingRef=useRef(false);
  const [ready,setReady]=useState(false),[status,setStatus]=useState<Status>("loading"),[attempt,setAttempt]=useState(0);
  const [watching,setWatching]=useState(false),[positionMessage,setPositionMessage]=useState("");
  useEffect(()=>{select.current=onSelect},[onSelect]);
  const stopLocation=useCallback(()=>{
    stopWatch.current?.();stopWatch.current=undefined;marker.current?.remove();marker.current=null;
    watchingRef.current=false;setWatching(false);setPositionMessage("");
  },[]);
  useEffect(()=>{data.current=jobs;selection.current=selected},[jobs,selected]);
  useEffect(()=>{
    if(!ready||!map.current)return;
    const view=map.current;view.getSource("jobs")?.setData(jobPoints(jobs));
    if(view.getLayer("selected-pin"))view.setFilter("selected-pin",["==",["get","id"],selected??""]);
    const chosen=jobs.find(j=>j.id===selected);
    if(chosen)view.jumpTo({center:[chosen.lng,chosen.lat],zoom:15});
    else if(jobs.length){
      const lngs=jobs.map(j=>j.lng),lats=jobs.map(j=>j.lat);
      view.fitBounds([[Math.min(...lngs),Math.min(...lats)],[Math.max(...lngs),Math.max(...lats)]],{padding:45,maxZoom:14,duration:0});
    }
  },[jobs,selected,ready]);

  useEffect(()=>{
    let alive=true,installed=false,offline=false,providerFailed=false,renderFailed=false;
    const timeout=window.setTimeout(()=>{
      if(!alive)return;
      if(installed)setStatus("partial");else activateFallback();
    },20000);
    const unavailable=()=>{if(alive){renderFailed=true;window.clearTimeout(timeout);setStatus("unavailable");setReady(false);stopLocation()}};
    function activateFallback(){
      if(!alive||offline||renderFailed)return;
      if(!map.current){unavailable();return}
      offline=true;installed=false;providerFailed=true;setReady(false);setStatus("fallback");window.clearTimeout(timeout);
      try{map.current.setStyle(fallbackStyle())}catch{unavailable()}
    }
    const hidden=()=>{if(document.hidden)stopLocation()};
    window.addEventListener("pagehide",stopLocation);document.addEventListener("visibilitychange",hidden);
    loadMap().then(lib=>{
      if(!alive||!container.current)return;
      const chosen=data.current.find(j=>j.id===selection.current);
      const view=new lib.Map({
        container:container.current,style:BASEMAP_URL,
        ...(chosen?{center:[chosen.lng,chosen.lat],zoom:15}:{bounds:[[107.54,-6.98],[107.75,-6.83]],fitBoundsOptions:{padding:12}}),
        cooperativeGestures:true,
        locale:{"Map.Title":"Peta interaktif penempatan","NavigationControl.ZoomIn":"Perbesar peta","NavigationControl.ZoomOut":"Perkecil peta","AttributionControl.ToggleAttribution":"Tampilkan atribusi peta","CooperativeGesturesHandler.WindowsHelpText":"Gunakan Ctrl dan gulir untuk memperbesar peta","CooperativeGesturesHandler.MacHelpText":"Gunakan tombol Command dan gulir untuk memperbesar peta","CooperativeGesturesHandler.MobileHelpText":"Gunakan dua jari untuk menggeser peta"},
        transformRequest:(url:string)=>({url,credentials:"omit",referrerPolicy:"no-referrer"}),
      });
      map.current=view;view.addControl(new lib.NavigationControl({showCompass:false}));
      view.on("style.load",()=>{
        if(!alive||renderFailed)return;
        try{
          if(!view.getSource("jobs"))view.addSource("jobs",{type:"geojson",data:jobPoints(data.current),cluster:true,clusterMaxZoom:13,clusterRadius:35});
          if(!view.getLayer("pins"))view.addLayer({id:"pins",type:"circle",source:"jobs",paint:{"circle-radius":["case",["has","point_count"],17,9],"circle-color":"#3f6446","circle-stroke-width":2,"circle-stroke-color":"#ffffff"}});
          // The offline background intentionally needs no external glyphs.
          if(!offline&&!view.getLayer("pin-count"))view.addLayer({id:"pin-count",type:"symbol",source:"jobs",filter:["has","point_count"],layout:{"text-field":["get","point_count_abbreviated"],"text-size":13,"text-font":["Noto Sans Regular"]},paint:{"text-color":"#ffffff"}});
          if(!view.getLayer("selected-pin"))view.addLayer({id:"selected-pin",type:"circle",source:"jobs",filter:["==",["get","id"],selection.current??""],paint:{"circle-radius":14,"circle-color":"#ffffff","circle-opacity":0.15,"circle-stroke-color":"#1e4c3c","circle-stroke-width":3}});
          installed=true;setReady(true);if(offline)setStatus("fallback");
        }catch{unavailable()}
      });
      view.on("load",()=>{if(alive&&!renderFailed){window.clearTimeout(timeout);setStatus(offline?"fallback":providerFailed?"partial":"online")}});
      view.on("error",event=>{
        if(!alive||renderFailed)return;
        if(event.sourceId==="jobs"){unavailable();return}
        providerFailed=true;
        if(!installed)activateFallback();else if(!offline)setStatus("partial");
      });
      view.on("click",event=>{
        if(!view.getLayer("pins"))return;
        const [hit]=view.queryRenderedFeatures(event.point,{layers:["pins"]});if(!hit)return;
        if(hit.properties.cluster_id!==undefined){
          void view.getSource("jobs")?.getClusterExpansionZoom(hit.properties.cluster_id).then(zoom=>{if(alive)view.jumpTo({center:hit.geometry.coordinates,zoom})}).catch(()=>{if(alive&&!offline)setStatus("partial")});
        }else if(hit.properties.id&&data.current.some(j=>j.id===hit.properties.id))select.current(hit.properties.id);
      });
    }).catch(unavailable);
    return ()=>{
      alive=false;window.clearTimeout(timeout);stopLocation();window.removeEventListener("pagehide",stopLocation);document.removeEventListener("visibilitychange",hidden);map.current?.remove();map.current=null;
    };
  },[attempt,stopLocation]);

  function toggleGps(){
    if(watchingRef.current){stopLocation();return}
    if(!window.isSecureContext){setPositionMessage("Untuk memakai lokasi perangkat, buka situs melalui HTTPS atau localhost. Daftar alamat tetap tersedia.");return}
    if(!navigator.geolocation||!map.current||!window.maplibregl||!ready){setPositionMessage("Lokasi perangkat belum tersedia. Gunakan daftar alamat.");return}
    watchingRef.current=true;setWatching(true);setPositionMessage("Menunggu lokasi perangkat…");
    const stop=watchDevice(navigator.geolocation,position=>{
      if(!map.current||!window.maplibregl||document.hidden)return;
      if(!marker.current){
        const dot=document.createElement("div");dot.textContent="Lokasi kamu";dot.setAttribute("role","img");dot.setAttribute("aria-label","Lokasi perangkat, hanya tampil di peta ini");
        Object.assign(dot.style,{background:"#234baa",color:"white",padding:"3px 8px",border:"2px solid white",borderRadius:"12px"});
        marker.current=new window.maplibregl.Marker({element:dot});
      }
      marker.current.setLngLat([position.coords.longitude,position.coords.latitude]).addTo(map.current);
      const time=new Intl.DateTimeFormat("id-ID",{timeStyle:"medium",timeZone:"Asia/Jakarta"}).format(position.timestamp);
      const accuracy=new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(position.coords.accuracy);
      setPositionMessage(`Akurasi sekitar ${accuracy} meter. Diperbarui pukul ${time} WIB.`);
    },()=>{stopLocation();setPositionMessage("Lokasi belum tersedia. Gunakan daftar alamat atau periksa izin lokasi browser.")});
    if(watchingRef.current)stopWatch.current=stop;else stop();
  }
  const current=jobs.find(job=>job.id===selected);
  return <div>
    <div ref={container} aria-label="Peta penempatan di Kota Bandung" role="region" style={{height:"min(48vh, 400px)",minHeight:220,background:"#eaf0e5"}}/>
    <p role="status">{messages[status]}</p>
    <div className="actions"><button type="button" className="secondary" onClick={()=>{stopLocation();setReady(false);setStatus("loading");setAttempt(value=>value+1)}}>Coba muat ulang peta</button></div>
    <p><a href="https://openfreemap.org/" rel="noreferrer">OpenFreeMap</a>{" · "}<a href="https://openmaptiles.org/" rel="noreferrer">OpenMapTiles</a>{" · "}<a href="https://www.openstreetmap.org/copyright" rel="noreferrer">© kontributor OpenStreetMap</a></p>
    {current&&<p><strong>{current.title}</strong><br/>{current.address}<br/><a href={`/lowongan/${encodeURIComponent(current.id)}`}>Detail posisi</a></p>}
    {ready&&<><p>Titik lokasi perangkat hanya tampil selama peta ini terbuka. Peta tidak bergeser otomatis mengikuti lokasimu.</p><button type="button" aria-pressed={watching} onClick={toggleGps}>{watching?"Matikan lokasi saya":"Tampilkan lokasi saya"}</button></>}
    <p role="status">{positionMessage}</p>
  </div>;
}
