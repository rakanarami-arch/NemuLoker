"use client";
import { useState } from "react";
export default function Download({
  variant,
  title,
}: {
  variant: string;
  title: string;
}) {
  const [status, setStatus] = useState("");
  return (
    <>
      <a
        className="btn"
        href={"/api/template/" + variant}
        download
        onClick={async (e) => {
          e.preventDefault();
          setStatus("Menyiapkan unduhan…");
          try {
            const r = await fetch("/api/template/" + variant);
            if (!r.ok) throw Error();
            const u = URL.createObjectURL(await r.blob()),
              a = document.createElement("a");
            a.href = u;
            a.download = variant + ".docx";
            a.click();
            setTimeout(() => URL.revokeObjectURL(u), 30000);
            setStatus("Dokumen siap. Buka dari unduhan perangkat.");
          } catch {
            setStatus("Unduhan gagal. Tekan Unduh CV untuk mencoba lagi.");
          }
        }}
      >
        Unduh CV {title}
      </a>
      <p role="status">{status}</p>
    </>
  );
}
