"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { days, type Profile, type Slot } from "@/lib/domain";
import {useClientReady} from "./useClientReady";
import {MAX_CV_BYTES} from "@/lib/cv-limits";
const time = (n: number) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, "0")).join(":");
export default function ProfileForm({
  p,
  asal,
  cv,
  account=false,
}: {
  p: Profile;
  asal: string;
  cv: string | null;
  account?:boolean;
}) {
  const ready = useClientReady();
  const [slots, setSlots] = useState<Slot[]>(p.slots ?? []),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  const dirty = useRef(false),
    status = useRef<HTMLParagraphElement>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form);
    const selected = data.get("file");
    if (selected instanceof File && selected.size > MAX_CV_BYTES) {
      setMsg("Pilih PDF atau DOCX hingga 4 MB. Lampiran sebelumnya tetap tersedia.");
      status.current?.focus();
      return;
    }
    setBusy(true);
    setFields({});
    setMsg("Menyimpan…");
    try {
      const r = await fetch("/api/profil", { method: "POST", body: data });
      const result = await r.json();
      if (!r.ok) {
        const errors: Record<string, string> = result.fields ?? {};
        setFields(errors);
        const name = Object.keys(errors)[0];
        const target = form.elements.namedItem(
          name === "slots" ? "start" : name,
        );
        if (target instanceof HTMLElement)
          requestAnimationFrame(() => target.focus());
        throw Error(result.error);
      }
      dirty.current = false;
      if(data.get("action")==="erase"){
        try{sessionStorage.removeItem("nemu-saved");sessionStorage.removeItem("nemu-journey")}catch{/* Browser storage may be unavailable; server data has already been deleted. */}
      }
      window.dispatchEvent(new Event("nemu-library-refresh"));
      if(typeof BroadcastChannel!=="undefined"){const channel=new BroadcastChannel("nemu-library");channel.postMessage("changed");channel.close()}
      location.assign(result.next);
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Gagal menyimpan. Coba lagi.",
      );
      setBusy(false);
      if (!form.querySelector(":focus")) status.current?.focus();
    }
  }
  function hidden(action: string) {
    return (
      <>
        <input name="action" type="hidden" value={action} />
        <input name="asal" type="hidden" value={asal} />
      </>
    );
  }
  function clean(action: string, title: string) {
    return (
      <form method="post" action="/api/profil"
        onSubmit={(e) => {
          if (!confirm(title + "?")) {
            e.preventDefault();
            return;
          }
          void submit(e);
        }}
      >
        {hidden(action)}
        <button type="submit" className="secondary" disabled={busy || !ready}>
          {title}
        </button>
      </form>
    );
  }
  return (
    <>
      <form
        onChange={() => {
          dirty.current = true;
        }}
        onSubmit={submit}
        className="panel"
      >
        {hidden("save")}
        <h2>Kelayakan</h2>
        <div className="grid">
          <label>
            Usia dalam tahun
            {fields.age && <span className="field-error">{fields.age}</span>}
            <input
              name="age"
              type="number"
              min="0"
              aria-invalid={!!fields.age}
              max="120"
              defaultValue={p.age}
            />
          </label>
          <label>
            Tanggal lahir (diutamakan jika diisi)
            {fields.birth && (
              <span className="field-error">{fields.birth}</span>
            )}
            <input
              name="birth"
              type="date"
              autoComplete="bday"
              defaultValue={p.birth}
            />
          </label>
          <label>
            Status pendidikan
            {fields.education && (
              <span className="field-error">{fields.education}</span>
            )}
            <select name="education" defaultValue={p.education}>
              <option value="">Belum diisi</option>
              <option value="siswa">Siswa aktif SMA/SMK</option>
              <option value="lulusan">Lulusan SMA/SMK</option>
              <option value="lain">Lainnya</option>
            </select>
          </label>
          <label>
            Jenjang selesai
            {fields.level && (
              <span className="field-error">{fields.level}</span>
            )}
            <select name="level" defaultValue={p.level}>
              <option value="">Belum diisi</option>
              {["SD", "SMP", "SMA/SMK", "Diploma/Sarjana"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
        <h2>Data tambahan</h2>
        <div className="grid">
          {(
            [
              ["first", "Nama depan atau tunggal", "text", "given-name"],
              ["last", "Nama belakang", "text", "family-name"],
              ["email", "Email", "email", "email"],
              ["phone", "Nomor telepon", "tel", "tel"],
              ["interests", "Minat bidang", "text", "off"],
            ] as const
          ).map(([k, label, t, a]) => (
            <label key={k}>
              {label}
              {fields[k] && <span className="field-error">{fields[k]}</span>}
              <input
                name={k}
                type={t}
                aria-invalid={!!fields[k]}
                spellCheck={t !== "email"}
                autoComplete={a}
                defaultValue={p[k]}
                maxLength={160}
              />
            </label>
          ))}
        </div>
        <h2 id="waktu-luang">Waktu luang</h2>
        {fields.slots && (
          <p className="field-error" role="alert">
            {fields.slots}
          </p>
        )}
        <p>
          Gunakan WIB. Jam selesai yang lebih awal berarti rentang berakhir
          keesokan hari.
        </p>
        {slots.map((s, i) => (
          <div className="slot" key={i}>
            <label>
              Hari
              <select
                name="day"
                value={s.day}
                onChange={(e) =>
                  setSlots(
                    slots.map((t, k) =>
                      k === i ? { ...t, day: Number(e.target.value) } : t,
                    ),
                  )
                }
              >
                {days.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            {(["start", "end"] as const).map((k) => (
              <label key={k}>
                {k === "start" ? "Mulai" : "Selesai"}
                <input
                  required
                  type="time"
                  name={k}
                  value={time(s[k])}
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(":").map(Number);
                    if (Number.isFinite(m))
                      setSlots(
                        slots.map((t, n) =>
                          n === i ? { ...t, [k]: h * 60 + m } : t,
                        ),
                      );
                  }}
                />
              </label>
            ))}
            <button
              className="secondary"
              type="button"
              onClick={() => setSlots(slots.filter((_, k) => k !== i))}
            >
              Hapus rentang
            </button>
          </div>
        ))}
        <div>
          <button
            className="secondary"
            type="button"
            onClick={() =>
              setSlots([...slots, { day: 5, start: 540, end: 720 }])
            }
            disabled={!ready || slots.length >= 21}
          >
            Tambah rentang
          </button>
        </div>
        <button disabled={busy || !ready}>Simpan profil dan kembali</button>
      </form>
      <section className="panel">
        <h2 id="cv-pribadi">CV pribadi</h2>
        <p>
          {account?"Profil dan CV akun bersifat sementara selama 24 jam. Menghapus profil/CV tidak menghapus akun, simpanan atau catatan lamaran.":"Data profil dan lampiran tersimpan selama sesi guest 24 jam."} Gunakan data rekaan untuk demo.
        </p>
        {cv && (
          <p>
            <a href="/api/profil">{cv} · Unduh CV aktif</a>
          </p>
        )}
        <form onSubmit={submit}>
          {hidden("upload")}
          <label>
            Pilih CV PDF atau DOCX hingga 4 MB, maksimal 20 halaman
            <input name="file" type="file" accept=".pdf,.docx" required />
          </label>
          <button disabled={busy || !ready}>{cv ? "Ganti CV" : "Simpan CV"}</button>
        </form>
        <div className="actions">
          {cv && clean("deleteCv", "Hapus CV dan ulasannya")}
          <a href="/template-cv#panduan">Panduan menyusun poin CV</a>
        </div>
      </section>
      {clean("erase", "Hapus profil beserta CV")}
      <p ref={status} tabIndex={-1} role="status" aria-live="polite">
        {msg}
      </p>
    </>
  );
}
