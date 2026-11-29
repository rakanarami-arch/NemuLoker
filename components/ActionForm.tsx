"use client";

import { useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";

export default function ActionForm({
  action,
  children,
  className,
  confirmMessage,
}: {
  action: string;
  children: ReactNode;
  className?: string;
  confirmMessage?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const message = useRef<HTMLParagraphElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if(confirmMessage&&!window.confirm(confirmMessage))return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(action, { method: "POST", body: data });
      if (!response.ok) {
        const text = response.headers
          .get("content-type")
          ?.startsWith("text/plain")
          ? (await response.text()).slice(0, 500)
          : "";
        throw new Error(
          text || "Penyimpanan gagal. Periksa isian lalu coba lagi.",
        );
      }
      const destination = new URL(response.url);
      if (!response.redirected || destination.origin !== location.origin) {
        throw new Error("Konfirmasi belum diterima. Coba kirim kembali.");
      }
      location.assign(destination.href);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Koneksi terputus. Coba lagi.",
      );
      setBusy(false);
      requestAnimationFrame(() => message.current?.focus());
    }
  }

  return (
    <form
      action={action}
      method="post"
      onSubmit={submit}
      className={className}
      aria-busy={busy}
    >
      <fieldset disabled={busy} className="form-fields">
        {children}
      </fieldset>
      <p role="status" aria-live="polite">
        {busy ? "Menyimpan perubahan…" : ""}
      </p>
      <p ref={message} tabIndex={-1} role="alert">
        {error}
      </p>
    </form>
  );
}
