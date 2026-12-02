"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <section className="notice">
      <h1>Halaman belum dapat dimuat</h1>
      <p>Layanan belum dapat memuat halaman ini. Coba lagi sebentar.</p>
      <button onClick={retry}>Coba lagi</button>
    </section>
  );
}
