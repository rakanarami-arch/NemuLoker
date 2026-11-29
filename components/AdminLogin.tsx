"use client";
import { useState } from "react";
import {useClientReady} from "./useClientReady";
export default function Login() {
  const ready=useClientReady();
  const [stage, setStage] = useState("login"),
    [message, msg] = useState(""),
    [secret, setSecret] = useState(""),
    [codes, setCodes] = useState(""),
    [saved, setSaved] = useState(false),
    [busy, b] = useState(false);
  return (
    <section className="panel">
      <h2>
        {stage === "login"
          ? "Masuk sebagai kurator"
          : "Verifikasi faktor kedua"}
      </h2>
      {secret && (
        <>
          <h3>Hubungkan aplikasi autentikator</h3>
          <p>
            Buka aplikasi autentikator, pilih tambah akun dengan kunci
            penyiapan, beri nama NemuLoker, lalu pilih kode berdasarkan waktu.
          </p>
          <label>
            Kunci penyiapan
            <input
              readOnly
              value={secret}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <p>
            Simpan kode pemulihan di tempat pribadi. Setiap kode dapat dipakai
            satu kali ketika autentikator tidak tersedia.
          </p>
          <pre aria-label="Kode pemulihan">{codes.split(" ").join("\n")}</pre>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              const href = URL.createObjectURL(
                new Blob(
                  ["Kode pemulihan NemuLoker\n" + codes.split(" ").join("\n")],
                  { type: "text/plain" },
                ),
              );
              const link = document.createElement("a");
              link.href = href;
              link.download = "nemuloker-kode-pemulihan.txt";
              link.click();
              setTimeout(() => URL.revokeObjectURL(href), 10000);
            }}
          >
            Unduh kode pemulihan
          </button>
          <label>
            <input
              type="checkbox"
              checked={saved}
              onChange={(e) => setSaved(e.target.checked)}
            />
            Kode pemulihan sudah disimpan secara pribadi
          </label>
        </>
      )}
      <form method="post" action="/api/auth/sign-in/email"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          b(true);
          msg("Memeriksa…");
          const f = new FormData(e.currentTarget);
          async function post(path: string, body: object) {
            const r = await fetch("/api/auth/" + path, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
            if (!r.ok)
              throw Error(
                r.status === 503
                  ? "Layanan autentikasi belum tersedia. Periksa instalasi Better Auth dan Prisma."
                  : r.status === 429
                    ? "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."
                    : "Email, kata sandi atau kode belum sesuai. Periksa dan coba lagi.",
              );
            return r.json();
          }
          try {
            if (stage === "login") {
              const password = f.get("password");
              const r = await post("sign-in/email", {
                email: f.get("email"),
                password,
              });
              if (!r.twoFactorRedirect) {
                const session = await fetch("/api/auth/get-session", {
                  cache: "no-store",
                }).then((r) => r.json());
                if (session?.user?.twoFactorEnabled) {
                  location.reload();
                  return;
                }
                const totp = await post("two-factor/enable", { password });
                setSecret(
                  new URL(totp.totpURI).searchParams.get("secret") ?? "",
                );
                setCodes(totp.backupCodes.join(" "));
              }
              setStage("totp");
              msg("Masukkan kode autentikator.");
            } else {
              if (secret && !saved)
                throw Error(
                  "Simpan kode pemulihan dan centang konfirmasinya terlebih dahulu.",
                );
              await post(
                stage === "backup"
                  ? "two-factor/verify-backup-code"
                  : "two-factor/verify-totp",
                { code: f.get("code"), trustDevice: false },
              );
              location.reload();
            }
          } catch (err) {
            msg(err instanceof Error ? err.message : "Coba lagi.");
          } finally {
            b(false);
          }
        }}
      >
        {stage === "login" ? (
          <>
            <label>
              Email admin
              <input
                type="email"
                name="email"
                autoComplete="username"
                spellCheck={false}
                required
              />
            </label>
            <label>
              Kata sandi
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
              />
            </label>
          </>
        ) : (
          <label>
            {stage === "backup" ? "Kode pemulihan" : "Kode autentikator"}
            <input
              name="code"
              autoComplete="one-time-code"
              spellCheck={false}
              inputMode={stage === "backup" ? "text" : "numeric"}
              pattern={stage === "backup" ? undefined : "[0-9]{6}"}
              maxLength={stage === "backup" ? 64 : 6}
              required
            />
          </label>
        )}
        <button disabled={busy || !ready}>
          {stage === "login" ? "Masuk" : "Periksa kode"}
        </button>
      </form>
      {stage !== "login" && !secret && (
        <button
          className="secondary"
          onClick={() => setStage(stage === "backup" ? "totp" : "backup")}
        >
          {stage === "backup"
            ? "Gunakan autentikator"
            : "Gunakan kode pemulihan"}
        </button>
      )}
      {stage !== "login" && (
        <button
          type="button"
          className="secondary"
          disabled={busy || !ready}
          onClick={async () => {
            const r = await fetch("/api/auth/sign-out", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: "{}",
            });
            if (r.ok) {
              setStage("login");
              setSecret("");
              setCodes("");
              setSaved(false);
              msg("");
            } else msg("Belum dapat kembali ke login. Muat ulang halaman.");
          }}
        >
          Kembali ke login
        </button>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
