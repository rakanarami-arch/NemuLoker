"use client";
import { useState } from "react";
export default function Guide() {
  const [draft, setDraft] = useState(""),
    [message, setMessage] = useState("");
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      setMessage("Teks disalin.");
    } catch {
      setMessage("Pilih teks dan gunakan perintah Salin pada perangkat.");
    }
  }
  return (
    <section id="panduan" className="panel">
      <h2>Susun poin CV di perangkatmu</h2>
      {[
        "Merekap nama peserta di lembar kerja dan menyerahkan daftar hadir kepada panitia.",
        "Memeriksa instalasi kabel jaringan sesuai daftar pemeriksaan guru.",
        "Menguji formulir pendaftaran kelompok dan mencatat lima masalah untuk diperbaiki.",
      ].map((s) => (
        <p key={s}>
          {s}{" "}
          <button className="secondary" onClick={() => copy(s)}>
            Salin contoh
          </button>
        </p>
      ))}
      <p>Sesuaikan contoh dengan kegiatan yang benar-benar kamu lakukan.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setDraft([...f.values()].filter(Boolean).join(". "));
        }}
      >
        {["Apa kegiatannya?", "Apa yang kamu kerjakan?", "Apa hasilnya?"].map(
          (s, i) => (
            <label key={s}>
              {s}
              <input name={"poin" + i} maxLength={300} />
            </label>
          ),
        )}
        <button>Susun draf</button>
      </form>
      <label>
        Draf yang bisa diedit
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} />
      </label>
      <button onClick={() => copy(draft)} disabled={!draft}>
        Salin draf
      </button>
      <p role="status">{message}</p>
    </section>
  );
}
