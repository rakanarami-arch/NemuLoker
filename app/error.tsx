"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="notice">
      <h1>Halaman belum dapat dimuat</h1>
      <p>Periksa koneksi layanan lokal lalu ulangi permintaan.</p>
      <button onClick={reset}>Coba lagi</button>
    </section>
  );
}
