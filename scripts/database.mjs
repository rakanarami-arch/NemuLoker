import {createBackup,verifyBackup} from "./database-core.mjs";
const command=process.argv[2]||"backup";
try{
  if(command==="backup"){const result=await createBackup();console.log("Cadangan terenkripsi dibuat: "+result.manifest);console.log("Tabel: "+result.tables);console.log("Simpan juga kunci .env.database-backup-key secara terpisah dan pribadi.");}
  else if(command==="verify"&&process.argv[3]){const result=await verifyBackup(process.argv[3]);console.log("Pemulihan ke database uji lulus: "+result.tables+" tabel, seluruh jumlah dan checksum data cocok.");}
  else throw Error("Gunakan: node --env-file=.env scripts/database.mjs backup | verify <manifest.json>");
}catch(error){console.error(error.message);process.exitCode=1}
