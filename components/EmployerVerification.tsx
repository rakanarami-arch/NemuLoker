import ActionForm from "./ActionForm";

type Employer={id:string;name:string;verified:boolean;revision:string;total:number;published:number};
export default function EmployerVerification({employers}:{employers:Employer[]}){
  return <section aria-labelledby="employer-verification-heading">
    <h2 id="employer-verification-heading">Verifikasi pemberi kerja</h2>
    <p>Pencabutan verifikasi menahan seluruh lowongan terbit milik pemberi kerja ini. Posisi yang masih draf, ditahan, atau ditutup mempertahankan statusnya. Seluruh posisi harus ditinjau ulang sebelum diterbitkan kembali.</p>
    {!employers.length&&<p>Belum ada pemberi kerja dalam katalog.</p>}
    {employers.map(employer=><details className="panel" key={employer.id}>
      <summary>{employer.name} · {employer.verified?"Terverifikasi":"Belum terverifikasi"}</summary>
      <p>{employer.published} lowongan terbit dari {employer.total} posisi.</p>
      {employer.verified?<ActionForm action="/api/admin" confirmMessage={`Cabut verifikasi ${employer.name} dan tahan ${employer.published} lowongan terbitnya? Seluruh posisinya perlu ditinjau ulang sebelum diterbitkan kembali.`}>
        <input type="hidden" name="action" value="revoke-employer"/>
        <input type="hidden" name="id" value={employer.id}/>
        <input type="hidden" name="employerRevision" value={employer.revision}/>
        <label>Alasan pencabutan dan rujukan pemeriksaan
          <textarea name="reason" autoComplete="off" required minLength={4} maxLength={191} rows={3}/>
        </label>
        <label><span><input type="checkbox" name="confirmRevocation" value="yes" required/>{" "}
          Saya memahami bahwa seluruh lowongan terbit milik {employer.name} akan ditahan dan semua posisinya harus ditinjau ulang.
        </span></label>
        <button type="submit">Cabut verifikasi dan tahan lowongan</button>
      </ActionForm>:<p>Periksa kembali identitas dan kanal setiap posisi melalui formulir kurasi sebelum menerbitkannya. Verifikasi ulang satu posisi tidak menerbitkan posisi lainnya secara otomatis.</p>}
    </details>)}
  </section>;
}
