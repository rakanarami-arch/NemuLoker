"use client";
import { useEffect, useState } from "react";
import { RUBRIC } from "../lib/cv-rubric";
import type { CvChoice, CvAssessment } from "../lib/cv-rubric";

type Props = {
  jobId: string;
  jobVersion: number;
  cvVersion: string;
  cvName: string;
  jobTitle: string;
};
type Result = {
  outdated?: boolean;
  id: string;
  assessment: CvAssessment;
  revision: number;
  choices: CvChoice[];
  confirmed: boolean;
};

async function post(path: string, payload: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(
      typeof error.error === "string"
        ? error.error
        : "Permintaan gagal. Muat ulang posisi untuk memeriksa sesi dan versi CV.",
    );
  }
  return res;
}

export default function CvReview({
  jobId,
  jobVersion,
  cvVersion,
  cvName,
  jobTitle,
}: Props) {
  const [consent, setConsent] = useState(false),
    [confirmed, setConfirmed] = useState(false);
  const [aiReady,setAiReady]=useState<boolean|null>(null);
  useEffect(()=>{
    let active=true;const abort=new AbortController();
    const update=async()=>{if(document.hidden)return;try{const res=await fetch("/api/ai/status",{cache:"no-store",signal:AbortSignal.any([abort.signal,AbortSignal.timeout(8000)])});const data=await res.json();if(active)setAiReady(res.ok&&data.enabled===true&&data.available===true)}catch{if(active)setAiReady(false)}};
    void update();const timer=window.setInterval(()=>void update(),10000);
    return()=>{active=false;abort.abort();window.clearInterval(timer)};
  },[]);
  const [result, setResult] = useState<Result | null>(null),
    [prior, setPrior] = useState<CvAssessment | null>(null);
  const [choices, setChoices] = useState<CvChoice[]>([]),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  const [contact, setContact] = useState(false),
    [key, setKey] = useState("");
  const assessment = result?.assessment;
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/cv-review?posisi=" + encodeURIComponent(jobId), {
      cache: "no-store",
      signal: abort.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((r: Result | null) => {
        if (r && !abort.signal.aborted) {
          setResult(r);
          setChoices(r.choices);
          setConfirmed(r.confirmed);
        }
      })
      .catch(() => {});
    return () => abort.abort();
  }, [jobId, cvVersion, jobVersion]);
  async function perform(
    operation: "analyze" | "export" | "rescore" | "delete" | "save",
  ) {
    if (busy) return;
    setBusy(true);
    setStatus("Sedang memproses…");
    try {
      if (operation === "delete") {
        if (!window.confirm("Hapus ulasan dan salinan revisi dari sesi ini?")) {
          setStatus("");
          return;
        }
        const res = await fetch("/api/cv-review", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: result?.id }),
        });
        if (!res.ok) throw new Error("Ulasan belum terhapus. Coba lagi.");
        setResult(null);
        setPrior(null);
        setKey("");
        setStatus("Ulasan dihapus.");
        return;
      }
      if (operation === "save" && result) {
        const response = await fetch("/api/cv-review", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: result.id,
            revision: result.revision,
            choices,
            confirmed,
          }),
        });
        if (!response.ok) throw Error("Draf berubah. Muat ulang halaman.");
        const saved = await response.json();
        setResult({ ...result, revision: saved.revision, choices, confirmed });
        setStatus("Draf tersimpan.");
        return;
      }
      if (operation === "export") {
        const response = await post("/api/cv-export", {
          id: result?.id,
          revision: result?.revision,
          choices,
          confirmed,
        });
        const href = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = href;
        link.download = "CV-revisi.docx";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(href), 30000);
        setStatus("Salinan DOCX siap diunduh.");
        return;
      }
      if (!consent)
        throw new Error("Centang persetujuan untuk memulai penilaian.");
      const requestKey = key || crypto.randomUUID();
      setKey(requestKey);
      const payload = {
        jobId,
        jobVersion,
        cvVersion,
        consent,
        requestKey,
        ...(operation === "rescore"
          ? {
              previousId: result?.id,
              revision: result?.revision,
              choices,
              confirmed,
            }
          : {}),
      };
      const next = (await (
        await post("/api/cv-review", payload)
      ).json()) as Result;
      setPrior(operation === "rescore" ? (assessment ?? null) : null);
      setResult(next);
      setChoices([]);
      setKey("");
      setConfirmed(false);
      setStatus("Penilaian selesai.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Coba lagi.");
    } finally {
      setBusy(false);
    }
  }
  function choose(choice: CvChoice) {
    setChoices((previous) => [
      ...previous.filter((c) => c.block !== choice.block),
      choice,
    ]);
    setConfirmed(false);
    setKey("");
  }
  const ready = Boolean(
    !result?.outdated && assessment?.complete &&
    confirmed &&
    choices.length === assessment.suggestions.length,
  );
  return (
    <section className="cv-review" aria-label="Penilaian CV pribadi">
      <h2>Nilai CV untuk posisi ini</h2>
      <p>
        Model lokal akan membandingkan berkas <strong>{cvName}</strong> dengan
        tugas {jobTitle}. Hanya kamu yang dapat melihat hasilnya selama sesi
        aktif. Kamu bisa menghapus ulasan atau mengganti CV. Gunakan data rekaan
        pada demo.
      </p>
      <label>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />{" "}
        Saya setuju CV dianalisis untuk posisi ini.
      </label>
      <p role="status">{aiReady===null?"Memeriksa kesiapan AI…":aiReady?"AI privat siap menerima penilaian.":"Layanan AI sedang tidak tersedia. Coba lagi sebentar."}</p>
      <button type="button" disabled={busy||aiReady!==true} onClick={() => perform("analyze")}>
        Nilai CV untuk posisi ini
      </button>
      <p aria-live="polite">{status}</p>
      {assessment && (
        <>
          <h3>Kualitas CV untuk {jobTitle}</h3>
          {assessment.notices && assessment.notices.length > 0 && (
            <div aria-live="polite">
              {assessment.notices.map((notice) => <p key={notice}>{notice}</p>)}
            </div>
          )}
          <p>
            <strong>
              {assessment.score === null
                ? "Skor belum dapat dihitung"
                : assessment.score + "%"}
            </strong>{" "}
            · Cakupan {assessment.covered}/{assessment.applicable}. Skor
            mengukur kecocokan isi CV dengan rubrik.
          </p>
          {prior && (
            <p>
              {prior.model === assessment.model &&
              prior.rubric === assessment.rubric
                ? "Penilaian sebelumnya"
                : "Penilaian baru dengan konfigurasi berbeda"}{" "}
              · {prior.score === null ? "Belum tersedia" : prior.score + "%"} ·
              Cakupan {prior.covered}/{prior.applicable}
            </p>
          )}
          <label>
            <input
              type="checkbox"
              checked={contact}
              onChange={(e) => setContact(e.target.checked)}
            />{" "}
            Saya sudah memeriksa bahwa kontak saya aktif.
          </label>
          <details>
            <summary>Bukti dan tindakan untuk 15 kriteria</summary>
            <ol>
              {assessment.criteria.map((c) => (
                <li key={c.id}>
                  <strong>{RUBRIC[c.id - 1][0]}</strong> ·{" "}
                  {c.grade === null ? "—" : c.grade + "/4"}
                  {prior &&
                    " (sebelumnya " +
                      (prior.criteria.find((p) => p.id === c.id)?.grade ??
                        "—") +
                      ")"}
                  <p>
                    {c.quote && <q>{c.quote}</q>} {c.reason} {c.next}
                  </p>
                </li>
              ))}
            </ol>
          </details>
          <details open={assessment.score !== null && assessment.score < 70}>
            <summary>Perbaiki CV saya</summary>
            {assessment.suggestions.length === 0 && (
              <p>Belum ada perubahan yang aman untuk diterapkan. Kamu tetap dapat memperbaiki CV secara manual.</p>
            )}
            {assessment.suggestions.map((s) => {
              const choice = choices.find((c) => c.block === s.block);
              return (
                <fieldset key={s.block}>
                  <legend>Usulan untuk bagian {s.block + 1}</legend>
                  <p>
                    <strong>Teks asli</strong>
                    <br />
                    {s.original}
                  </p>
                  <p>
                    <strong>Usulan</strong>
                    <br />
                    {s.proposal}
                  </p>
                  <p>
                    <strong>Alasan</strong>
                    <br />
                    {s.reason}
                  </p>
                  {(["accept", "edit", "skip"] as const).map((action, i) => (
                    <label key={action}>
                      <input
                        name={"keputusan-" + s.block}
                        type="radio"
                        checked={choice?.action === action}
                        onChange={() =>
                          choose({ block: s.block, action, text: s.proposal })
                        }
                      />
                      {["Terima", "Edit", "Lewati"][i]}
                    </label>
                  ))}
                  {choice?.action === "edit" && (
                    <label>
                      Teks pilihanmu
                      <textarea
                        maxLength={5000}
                        value={choice.text}
                        onChange={(e) =>
                          choose({ ...choice, text: e.target.value })
                        }
                      />
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      navigator.clipboard
                        .writeText(
                          choice?.action === "edit"
                            ? (choice.text ?? s.proposal)
                            : s.proposal,
                        )
                        .then(() => setStatus("Usulan disalin."))
                        .catch(() =>
                          setStatus(
                            "Pilih teks usulan dan salin dari menu perangkat.",
                          ),
                        )
                    }
                  >
                    Salin usulan
                  </button>
                </fieldset>
              );
            })}
            <button disabled={busy || result?.outdated} onClick={() => perform("save")}>
              Simpan pilihan revisi
            </button>
            <h4>Pratinjau semua bagian yang terbaca</h4>
            {assessment.blocks.map((block, i) => {
              const choice = choices.find((c) => c.block === i);
              return (
                <p key={i}>
                  {choice?.action === "edit"
                    ? choice.text
                    : choice?.action === "accept"
                      ? assessment.suggestions.find((s) => s.block === i)
                          ?.proposal
                      : block}
                </p>
              );
            })}
            {assessment.complete ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />{" "}
                  Saya telah meninjau seluruh bagian dan membenarkan pengalaman
                  serta fakta tambahan.
                </label>
                <button
                  type="button"
                  disabled={busy || !ready}
                  onClick={() => perform("export")}
                >
                  Unduh salinan DOCX
                </button>
                <button
                  type="button"
                  disabled={busy || !ready || aiReady!==true}
                  onClick={() => perform("rescore")}
                >
                  Nilai ulang salinan
                </button>
              </>
            ) : (
              <p>
                Susunan sumber belum dapat dipindahkan sepenuhnya. Salin saran
                yang kamu pilih ke editor dokumenmu.
              </p>
            )}
          </details>
          <button
            type="button"
            disabled={busy}
            onClick={() => perform("delete")}
          >
            Hapus ulasan
          </button>
        </>
      )}
    </section>
  );
}
