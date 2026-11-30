import type { MapJob } from "./map";

type Point = [number, number];
type Feature = {
  type: "Feature";
  geometry: { type: "Point"; coordinates: Point };
  properties: { id: string };
};
type FeatureData = { type: "FeatureCollection"; features: Feature[] };
type ClickEvent = { point: { x: number; y: number } };
type GeoSource = {
  setData(data: FeatureData): void;
  getClusterExpansionZoom(id: number): Promise<number>;
};
export type MapView = {
  on(name: "load" | "style.load", fn: () => void): void;
  on(name: "error", fn: (event: {sourceId?:string}) => void): void;
  on(name: "click", fn: (e: ClickEvent) => void): void;
  addSource(name: string, source: Record<string, unknown>): void;
  getSource(name: string): GeoSource | undefined;
  addLayer(layer: Record<string, unknown>): void;
  getLayer(name: string): unknown;
  addControl(control: object): void;
  queryRenderedFeatures(
    point: ClickEvent["point"],
    options: { layers: string[] },
  ): {
    properties: { id?: string; cluster_id?: number };
    geometry: { coordinates: Point };
  }[];
  jumpTo(options: { center: Point; zoom: number }): void;
  setStyle(style:Record<string,unknown>): void;
  setFilter(name:string,filter:unknown[]): void;
  fitBounds(bounds:[Point,Point],options:{padding:number;maxZoom:number;duration:number}): void;
  remove(): void;
};
export type Marker = {
  setLngLat(point: Point): Marker;
  addTo(map: MapView): Marker;
  remove(): void;
};
type MapLibrary = {
  Map: new (options: Record<string, unknown>) => MapView;
  Marker: new (options: { element: HTMLElement }) => Marker;
  NavigationControl: new (options: { showCompass: boolean }) => object;
};
declare global {
  interface Window {
    maplibregl?: MapLibrary;
  }
}
let pending: Promise<MapLibrary> | undefined;
let moduleAttempt=0;
function loadStyles():Promise<void> {
  return new Promise((resolve,reject)=>{
    const existing=document.querySelector<HTMLLinkElement>("link[data-map-style]");
    if(existing?.sheet){resolve();return}
    const css=existing??document.createElement("link");
    css.rel="stylesheet";css.href="/vendor/maplibre-gl.css";css.dataset.mapStyle="";
    const cleanup=()=>{window.clearTimeout(timeout);css.removeEventListener("load",loaded);css.removeEventListener("error",failed)};
    const loaded=()=>{cleanup();resolve()};
    const failed=()=>{cleanup();css.remove();reject(new Error("Gaya peta gagal dimuat."))};
    const timeout=window.setTimeout(failed,15000);
    css.addEventListener("load",loaded,{once:true});css.addEventListener("error",failed,{once:true});
    if(!existing)document.head.append(css);
  });
}
function loadModule():Promise<MapLibrary> {
  if(window.maplibregl)return Promise.resolve(window.maplibregl);
  return new Promise<MapLibrary>((resolve,reject)=>{
    let settled=false;
    const failed=()=>{if(settled)return;settled=true;window.clearTimeout(timeout);reject(new Error("Peta gagal dimuat."))};
    const timeout=window.setTimeout(failed,15000);
    const attempt=moduleAttempt++;
    const entry="/vendor/maplibre-gl.mjs"+(attempt?`?retry=${attempt}`:"");
    // MapLibre 6 ships ESM. Keep the runtime module and its workers together in public/vendor.
    void import(/* webpackIgnore: true */ entry).then(imported=>{
      if(settled)return;
      if(typeof imported.Map!=="function"||typeof imported.Marker!=="function"||typeof imported.NavigationControl!=="function")throw new Error("Modul peta tidak lengkap.");
      window.maplibregl={Map:imported.Map,Marker:imported.Marker,NavigationControl:imported.NavigationControl};
      settled=true;
      window.clearTimeout(timeout);
      resolve(window.maplibregl);
    }).catch(failed);
  });
}
export function loadMap(): Promise<MapLibrary> {
  if(pending)return pending;
  const task=Promise.all([loadModule(),loadStyles()]).then(([library])=>library);
  pending = task.catch((reason) => {
    pending = undefined;
    throw reason;
  });
  return pending;
}
export const BASEMAP_URL="https://tiles.openfreemap.org/styles/liberty";
export function fallbackStyle(){return {version:8,sources:{},layers:[{id:"offline-background",type:"background",paint:{"background-color":"#eaf0e5"}}]}}
export function jobPoints(jobs: MapJob[]): FeatureData {
  return {
    type: "FeatureCollection",
    features: jobs.map((job) => ({
      type: "Feature",
      properties: { id: job.id },
      geometry: { type: "Point", coordinates: [job.lng, job.lat] },
    })),
  };
}
