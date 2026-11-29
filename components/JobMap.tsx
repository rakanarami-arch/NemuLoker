"use client";
import {useId,useMemo,useState} from "react";
import {type MapJob,routeToJob} from "../lib/map";
import MapCanvas from "./MapCanvas";

export default function JobMap({ jobs }: { jobs: MapJob[] }) {
  const panelId=useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<string | undefined>(
    jobs.length === 1 ? jobs[0].id : undefined,
  );
  const results = useMemo(() => {
    const phrase = query.trim().toLocaleLowerCase("id");
    return jobs.filter((job) =>
      [job.title, job.company, job.district, job.address]
        .join(" ")
        .toLocaleLowerCase("id")
        .includes(phrase),
    );
  }, [query, jobs]);
  const effectiveSelected=results.some(job=>job.id===selected)?selected:results.length===1?results[0].id:undefined;
  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      setMessage("Alamat disalin.");
    } catch {
      setMessage("Pilih teks alamat di daftar lalu salin secara manual.");
    }
  }
  if (!jobs.length)
    return <p>Belum ada titik penempatan terkonfirmasi untuk hasil ini.</p>;
  return (
    <section className="job-map" aria-label="Peta Kota Bandung">
      <p>
        Saat peta dibuka, OpenFreeMap menerima alamat IP dan area peta yang
        ditampilkan.
      </p>
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        {open ? "Tutup peta" : "Peta Kota Bandung"}
      </button>
      {open && (
        <div id={panelId}>
          <p>
            <label>
              Cari posisi, pemberi kerja, atau kecamatan{" "}
              <input
                type="search"
                autoComplete="off"
                name="pencarianPeta"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </p>
          <MapCanvas
            jobs={results}
            selected={effectiveSelected}
            onSelect={setSelected}
          />
          <h3>Alamat penempatan</h3>
          {results.length === 0 && (
            <p>Alamat belum ditemukan. Ubah kata pencarian.</p>
          )}
          <ul>
            {results.map((job) => (
              <li
                key={job.id}
                style={{ marginBlock: "1rem", overflowWrap: "anywhere" }}
              >
                <a href={`/lowongan/${encodeURIComponent(job.id)}`}>
                  {job.title}
                </a>
                <p>{job.address}</p>
                <button
                  type="button"
                  className="secondary"
                  aria-pressed={effectiveSelected===job.id}
                  onClick={() => setSelected(job.id)}
                >
                  Tampilkan pin {job.title}
                </button>{" "}
                <button type="button" onClick={() => copyAddress(job.address)}>
                  Salin alamat
                </button>{" "}
                <a
                  href={routeToJob(job)}
                  referrerPolicy="no-referrer"
                  rel="noreferrer"
                >
                  Buka rute di Google Maps
                </a>
              </li>
            ))}
          </ul>
          <p role="status">{message}</p>
        </div>
      )}
    </section>
  );
}
