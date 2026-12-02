import { test, expect } from "vitest";
import { assertPageContent } from "../scripts/smoke-content.mjs";
test("smoke rejects error screens even when the response is HTML with the correct application branding",()=>{
  expect(()=>assertPageContent("/","<header>NemuLoker</header><h1>Halaman belum dapat dimuat</h1>")).toThrow("halaman error");
});
test("smoke rejects a layout without the requested catalog page content",()=>{
  for(const path of ["/","/beranda","/lowongan","/tersimpan","/lamaran"])
    expect(()=>assertPageContent(path,"<header>NemuLoker Beranda Cari lowongan Lowongan tersimpan</header><main></main>")).toThrow("konten utama");
});
test("smoke accepts actual page content for every catalog-dependent menu",()=>{
  for(const [path,title] of [["/","Eksplorasi peluang."],["/beranda","Pekerjaan impianmu,"],["/lowongan","Temukan pekerjaan yang tepat"],["/tersimpan","Lowongan tersimpan"],["/lamaran","Pantau perjalanan lamaranmu"]])
    expect(()=>assertPageContent(path,`<header>NemuLoker</header><main><h1>${title}</h1></main>`)).not.toThrow();
});
