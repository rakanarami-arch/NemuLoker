import type { CSSProperties } from "react";
const paths: Record<string, string> = {
  home: "m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z",
  work: "M8 7V4h8v3M3 7h18v14H3ZM3 11c6 4 12 4 18 0M10 12h4v4h-4Z",
  bookmark: "M6 3h12v18l-6-4-6 4Z", file: "M14 2H5v20h14V7ZM14 2v6h5M8 12h8M8 16h8",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-3a8 8 0 0 1 16 0v3",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1 5 6 6",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  arrow: "M4 12h16m-6-6 6 6-6 6", back: "M20 12H4m6-6-6 6 6 6",
  menu: "M3 6h18M3 12h18M3 18h18", close: "m5 5 14 14M19 5 5 19",
  check: "m4 12 5 5L20 6", clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2",
  help: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 8a3 3 0 0 1 6 1c0 2-3 2-3 5M12 17h.01",
  settings: "M4 7h16M4 17h16M9 4v6M15 14v6", upload: "M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5",
  spark: "m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z", mail: "M3 5h18v14H3Zm0 0 9 8 9-8",
  building: "M4 22V4h11v18m0-12h5v12M7 8h4M7 12h4M7 16h4M2 22h20",
};
export default function Icon({ name, size = 21, style }: { name: string; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}><path d={paths[name] ?? paths.file} /></svg>;
}
