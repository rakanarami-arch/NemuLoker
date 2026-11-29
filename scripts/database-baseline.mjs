import fs from "node:fs/promises";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import mariadb from "mariadb";
import {sourceRoot,projectRoot,connect,connectionConfig,withScratch,prisma,schemaSnapshot,snapshot,createBackup,verifyBackup} from "./database-core.mjs";

const legacy=["202611250001_initial","202611250002_private_profile","202611260001_catalog","202611270001_auth_lockout"];
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
export async function baselineDatabase(){
  const connection=await connect(true),adminConfig=await connectionConfig(true);
  let acquired=false;
  try{
    const [{name}]=await connection.query("SELECT DATABASE() AS name");
    const [{locked}]=await connection.query("SELECT GET_LOCK(?,0) AS locked",["nemu-db-upgrade:"+name]);
    if(Number(locked)!==1)throw Error("Pemeriksaan migrasi lain sedang berjalan.");acquired=true;
    const [{exists}]=await connection.query("SELECT COUNT(*) AS `exists` FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='_prisma_migrations'");
    const history=Number(exists)?await connection.query("SELECT migration_name,checksum,finished_at,rolled_back_at FROM _prisma_migrations ORDER BY started_at"):[];
    for(const row of history){
      if(!row.finished_at||row.rolled_back_at)throw Error("Ada migrasi gagal atau dibatalkan. Periksa riwayat sebelum melanjutkan.");
      const file=await fs.readFile(path.join(sourceRoot,"prisma/migrations",row.migration_name,"migration.sql"));
      const text=file.toString("utf8"),checks=[hash(file),hash(text.replaceAll("\r\n","\n")),hash(text.replaceAll("\r\n","\n").replaceAll("\n","\r\n"))];
      if(!checks.includes(row.checksum))throw Error("Checksum migrasi berubah: "+row.migration_name);
    }
    const available=(await fs.readdir(path.join(sourceRoot,"prisma/migrations"))).filter(name=>/^\d+_/.test(name)).sort();
    if(history.length&&(history.length<legacy.length||history.length>available.length||history.some((row,index)=>row.migration_name!==available[index])))throw Error("Riwayat migrasi tidak sesuai paket yang diperiksa.");
    if(history.length>=legacy.length+1){const status=await prisma(["migrate","status"],adminConfig);if(status.code!==0)throw Error("Periksa migrasi tertunda dengan db:migrate setelah membuat cadangan. "+status.output);const diff=await prisma(["migrate","diff","--from-config-datasource","--to-schema",path.join(sourceRoot,"prisma/schema.prisma"),"--exit-code"],adminConfig);if(diff.code!==0)throw Error("Schema aktif berbeda dari Prisma. "+diff.output);return {alreadyCurrent:true,migrations:history.length,schemaMatches:true};}

    // Replay the original SQL on the same MariaDB version, never on the live schema.
    const temp=await fs.mkdtemp(path.join(projectRoot,".env.schema-check-"));
    const migrationPath=path.join(temp,"migrations");await fs.mkdir(migrationPath);
    for(const migration of legacy){const dest=path.join(migrationPath,migration);await fs.mkdir(dest);await fs.copyFile(path.join(sourceRoot,"prisma/migrations",migration,"migration.sql"),path.join(dest,"migration.sql"));}
    await fs.copyFile(path.join(sourceRoot,"prisma/migrations/migration_lock.toml"),path.join(migrationPath,"migration_lock.toml"));
    const configFile=path.join(temp,"prisma.config.mjs");
    await fs.writeFile(configFile,'import {defineConfig} from "prisma/config"; export default defineConfig({schema:'+JSON.stringify(path.join(sourceRoot,"prisma/schema.prisma"))+',migrations:{path:'+JSON.stringify(migrationPath)+'},datasource:{url:process.env.DATABASE_URL}});\n');
    await withScratch("migrate",async config=>{
      const applied=await prisma(["migrate","deploy"],config,configFile);if(applied.code!==0)throw Error(applied.output);
      const scratch=await mariadb.createConnection(config);
      try{if(await schemaSnapshot(scratch)!==await schemaSnapshot(connection))throw Error("Skema aktif berbeda dari empat migrasi lama. Tidak melakukan baseline atau reset.");}finally{await scratch.end()}
    });
    const backup=await createBackup();await verifyBackup(backup.manifest);
    const before=await snapshot(connection);delete before._prisma_migrations;
    for(const migration of legacy){if(history.some(row=>row.migration_name===migration))continue;const recorded=await prisma(["migrate","resolve","--applied",migration],adminConfig);if(recorded.code!==0)throw Error(recorded.output);}
    const deployed=await prisma(["migrate","deploy"],adminConfig);if(deployed.code!==0)throw Error(deployed.output);
    const after=await snapshot(connection);delete after._prisma_migrations;
    if(Object.entries(before).some(([table,value])=>JSON.stringify(value)!==JSON.stringify(after[table]))||Object.entries(after).some(([table,value])=>!before[table]&&value.rows!==0))throw Error("Data aplikasi berubah selama migrasi. Periksa aktivitas aplikasi dan cadangan; tidak melakukan pemulihan otomatis.");
    const diff=await prisma(["migrate","diff","--from-config-datasource","--to-schema",path.join(sourceRoot,"prisma/schema.prisma"),"--exit-code"],adminConfig);
    if(diff.code!==0)throw Error("Pemeriksaan akhir schema Prisma belum lulus. "+diff.output);
    const migrations=await connection.query("SELECT migration_name,finished_at FROM _prisma_migrations ORDER BY started_at");
    return {alreadyCurrent:false,migrations:migrations.length,backup:backup.manifest,dataPreserved:true,schemaMatches:true};
  }finally{try{if(acquired){const [{name}]=await connection.query("SELECT DATABASE() AS name");await connection.query("SELECT RELEASE_LOCK(?)",["nemu-db-upgrade:"+name])}}finally{await connection.end()}}
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){try{console.log(JSON.stringify(await baselineDatabase(),null,2))}catch(error){console.error(error.message);process.exitCode=1}}
