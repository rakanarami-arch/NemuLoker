import {describe,it,expect} from "vitest";
import {canRewrite,groundedRewrite,selectSuggestions} from "../lib/cv-suggestions";
import {previewCv} from "../lib/cv-rubric";
describe("penjagaan fakta usulan CV",()=>{
  it("menahan perubahan minat/ketiadaan pengalaman menjadi klaim pengalaman",()=>{
    for(const source of ["Saya ingin belajar administrasi.","Belum memiliki pengalaman kegiatan.","Saya berencana belajar Excel."]){
      expect(canRewrite(source)).toBe(false);
      expect(groundedRewrite(source,"Saya telah merekap data dan menyusun laporan.")).toBe(false);
    }
  });
  it("menahan angka, persentase, sertifikat, frekuensi dan kualitas rekaan",()=>{
    const source="Menyusun laporan untuk tim panitia sekolah.";
    for(const extra of ["dengan efisiensi 20%","setiap bulan","dengan sertifikat Excel","secara akurat dan terstruktur"])
      expect(groundedRewrite(source,source+" "+extra)).toBe(false);
    expect(groundedRewrite("Merekap 40 barang di Excel.","Merekap 40% barang di Excel.")).toBe(false);
    expect(groundedRewrite("Merekap 40 barang di Excel.","Merekap ４０ barang memakai Excel.")).toBe(true);
  });
  it("menahan penghilangan rincian sumber dan judul tanpa tindakan",()=>{
    expect(groundedRewrite("Merekap data peserta untuk tim panitia sekolah.","Merekap data peserta.")).toBe(false);
    for(const text of ["Pendidikan: sedang menempuh sekolah menengah.","Ketersediaan: Sabtu 09.00-12.00.","Pengalaman kegiatan sekolah 2026"])
      expect(canRewrite(text)).toBe(false);
  });
  it("memperbaiki ejaan sederhana dari sumber ketika usulan model ditahan",()=>{
    const blocks=["saya bantu cek daftar barang lalu saya masukin datanya ke lembar kerja.","habis itu saya bikin laporan untuk tim panitia sekolah."];
    const selected=selectSuggestions(blocks,[{block:0,original:blocks[0],proposal:"Saya menjadi kepala gudang dan meraih efisiensi 20%.",reason:"Dikarang"}]);
    expect(selected.rejected).toBe(1);expect(selected.local).toBe(2);expect(selected.suggestions).toHaveLength(2);
    expect(selected.suggestions[0].proposal).toBe("Saya membantu memeriksa daftar barang lalu saya memasukkan data ke lembar kerja.");
    expect(selected.suggestions[1].proposal).toBe("Kemudian saya membuat laporan untuk tim panitia sekolah.");
    expect(selected.notices.length).toBeGreaterThan(0);
  });
  it("mempertahankan edit manual yang dikonfirmasi pengguna",()=>{
    const blocks=["Merekap daftar barang."],review={blocks,complete:true,suggestions:[{block:0,original:blocks[0],proposal:"Merekap daftar barang memakai Excel.",reason:"contoh"}]} as Parameters<typeof previewCv>[0];
    expect(previewCv(review,[{block:0,action:"edit",text:"Merekap 40 barang memakai Excel."}],true)).toEqual(["Merekap 40 barang memakai Excel."]);
    expect(()=>previewCv(review,[{block:0,action:"edit",text:"Merekap 40 barang memakai Excel."}],false)).toThrow();
  });
});
