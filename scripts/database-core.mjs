import fs from "node:fs/promises";
import {createReadStream,createWriteStream} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {parseEnv} from "node:util";
import {randomBytes,randomUUID,createHash,createCipheriv,createDecipheriv} from "node:crypto";
import {createGzip,gunzipSync} from "node:zlib";
import {pipeline} from "node:stream/promises";
import {spawn} from "node:child_process";
import mariadb from "mariadb";

export const sourceRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
export const projectRoot=path.resolve(process.env.NEMU_DB_PROJECT_ROOT||sourceRoot);
export const backupRoot=path.join(projectRoot,".env.db-backups");
const keyFile=path.join(projectRoot,".env.database-backup-key");
export const identifier=name=>{if(!/^[a-zA-Z0-9_]+$/.test(name))throw Error("Nama database atau tabel tidak valid.");return "`"+name+"`"};
export function liveName(){const name=new URL(process.env.DATABASE_URL).pathname.slice(1);identifier(name);return name}
export async function connectionConfig(admin=false){
  const url=new URL(admin&&process.env.DATABASE_ADMIN_URL?process.env.DATABASE_ADMIN_URL:process.env.DATABASE_URL);
  if(!["localhost","127.0.0.1"].includes(url.hostname))throw Error("Peralatan ini dibatasi untuk database lokal. Siapkan prosedur terpisah untuk server publik.");
  const config={host:url.hostname,port:Number(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:url.pathname.slice(1),timezone:"Z",autoJsonMap:false};
  identifier(config.database);
  if(admin&&process.env.DATABASE_ADMIN_URL){const app=new URL(process.env.DATABASE_URL);if(config.database!==app.pathname.slice(1)||config.port!==Number(app.port||3306))throw Error("URL administratif harus mengarah ke database dan port aplikasi yang sama.");}
  if(admin&&!process.env.DATABASE_ADMIN_URL&&config.port===33327&&config.database==="nemutest"){
    const privateConfig=parseEnv(await fs.readFile(path.join(projectRoot,".local/maria-admin.env"),"utf8"));
    if(!privateConfig.QA_DB_ROOT_PASSWORD)throw Error("Kredensial migrasi lokal belum tersedia.");
    config.user="root";config.password=privateConfig.QA_DB_ROOT_PASSWORD;
  } else if(admin&&!process.env.DATABASE_ADMIN_URL&&process.env.MARIADB_ROOT_PASSWORD){
    config.user="root";config.password=process.env.MARIADB_ROOT_PASSWORD;
  }
  return config;
}
export async function connect(admin=false){return mariadb.createConnection(await connectionConfig(admin))}
export function executor(connection){return {rows:(sql,params=[])=>connection.query(sql,params),run:async(sql,params=[])=>Number((await connection.query(sql,params)).affectedRows)}}
export async function snapshot(connection){
  const rows=await connection.query("SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME");
  const result={};
  for(const {name} of rows){
    const keys=await connection.query("SELECT COLUMN_NAME AS name FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND INDEX_NAME='PRIMARY' ORDER BY SEQ_IN_INDEX",[name]);
    if(!keys.length)throw Error("Tabel tanpa primary key belum didukung oleh pemeriksaan cadangan: "+name);
    const data=await connection.query("SELECT * FROM "+identifier(name)+" ORDER BY "+keys.map(k=>identifier(k.name)).join(","));
    const hash=createHash("sha256");
    for(const row of data)hash.update(JSON.stringify(row,(_,value)=>typeof value==="bigint"?{$bigint:String(value)}:value)+"\n");
    result[name]={rows:data.length,sha256:hash.digest("hex")};
  }
  return result;
}
export async function schemaSnapshot(connection){
  const tables=await connection.query("SELECT TABLE_NAME AS name,ENGINE AS engine,TABLE_COLLATION AS collation FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME<>'_prisma_migrations' ORDER BY TABLE_NAME");
  const columns=await connection.query("SELECT TABLE_NAME AS tableName,COLUMN_NAME AS name,ORDINAL_POSITION AS position,COLUMN_TYPE AS type,IS_NULLABLE AS nullable,COLUMN_DEFAULT AS defaultValue,EXTRA AS extra,CHARACTER_SET_NAME AS charset,COLLATION_NAME AS collation FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME<>'_prisma_migrations' ORDER BY TABLE_NAME,ORDINAL_POSITION");
  const indexes=await connection.query("SELECT TABLE_NAME AS tableName,INDEX_NAME AS name,NON_UNIQUE AS nonUnique,SEQ_IN_INDEX AS position,COLUMN_NAME AS columnName,SUB_PART AS prefixLength FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME<>'_prisma_migrations' ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX");
  const relations=await connection.query("SELECT k.TABLE_NAME AS tableName,k.CONSTRAINT_NAME AS name,k.COLUMN_NAME AS columnName,k.REFERENCED_TABLE_NAME AS targetTable,k.REFERENCED_COLUMN_NAME AS targetColumn,r.DELETE_RULE AS onDelete,r.UPDATE_RULE AS onUpdate FROM information_schema.KEY_COLUMN_USAGE k JOIN information_schema.REFERENTIAL_CONSTRAINTS r ON r.CONSTRAINT_SCHEMA=k.CONSTRAINT_SCHEMA AND r.TABLE_NAME=k.TABLE_NAME AND r.CONSTRAINT_NAME=k.CONSTRAINT_NAME WHERE k.CONSTRAINT_SCHEMA=DATABASE() AND k.REFERENCED_TABLE_NAME IS NOT NULL ORDER BY k.TABLE_NAME,k.CONSTRAINT_NAME,k.ORDINAL_POSITION");
  return JSON.stringify({tables,columns,indexes,relations},(_,value)=>typeof value==="bigint"?String(value):value);
}
async function backupKey({create=false}={}){
  try{const value=parseEnv(await fs.readFile(keyFile,"utf8")).NEMU_BACKUP_KEY;if(!/^[a-f0-9]{64}$/i.test(value||""))throw Error("Format kunci cadangan tidak valid.");return Buffer.from(value,"hex");}
  catch(error){if(error.code!=="ENOENT")throw error;if(!create)throw Error("Kunci cadangan tidak ditemukan. Pulihkan salinan kunci sebelum memverifikasi cadangan.");const key=randomBytes(32);try{await fs.writeFile(keyFile,"NEMU_BACKUP_KEY="+key.toString("hex")+"\n",{flag:"wx",mode:0o600});return key}catch(writeError){if(writeError.code==="EEXIST")return backupKey();throw writeError}}
}
async function hashFile(file){const hash=createHash("sha256");for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest("hex")}
function clientPath(name){return process.env.MARIADB_BIN?path.join(process.env.MARIADB_BIN,name+(process.platform==="win32"?".exe":"")):process.platform==="win32"?path.join(process.env.ProgramFiles||"C:/Program Files","MariaDB 12.2/bin",name+".exe"):name}
function client(config,name,options){
  if(!["localhost","127.0.0.1"].includes(config.host))throw Error("Utilitas lokal hanya diizinkan pada loopback.");
  const child=spawn(clientPath(name),["--no-defaults","--skip-ssl","--protocol=TCP","--host="+config.host,"--port="+config.port,"--user="+config.user,...options],{windowsHide:true,env:{...process.env,MYSQL_PWD:config.password},stdio:["pipe","pipe","pipe"]});
  let errorCode="",diagnostic="";child.stderr.on("data",chunk=>{const match=String(chunk).match(/ERROR\s+\d+/i);if(match)errorCode=match[0];diagnostic=(diagnostic+String(chunk)).slice(0,4000)});child.stdin.on("error",()=>{});
  const done=new Promise((resolve,reject)=>{child.once("error",()=>reject(Error("Utilitas MariaDB belum dapat dijalankan. Periksa MARIADB_BIN.")));child.once("close",code=>{if(code===0)return resolve();const error=Error("Utilitas MariaDB gagal"+(errorCode?" ("+errorCode+")":"")+". Kredensial dan isi SQL tidak dicetak.");error.diagnostic=config.password?diagnostic.replaceAll(config.password,"[redacted]"):diagnostic;reject(error)})});
  return {child,done};
}
export async function createBackup(){
  const config=await connectionConfig(true),connection=await mariadb.createConnection(config);
  const key=await backupKey({create:true}),iv=randomBytes(12),createdAt=new Date().toISOString();
  const directory=path.join(backupRoot,config.database+"-"+createdAt.replace(/[:.]/g,"-")+"-"+randomBytes(3).toString("hex"));
  await fs.mkdir(directory,{recursive:true,mode:0o700});
  const file=path.join(directory,"database.sql.gz.aes");
  try{
    const before=await snapshot(connection);
    const header={format:"nemuloker-db-v1",database:config.database,createdAt,keyId:createHash("sha256").update(key).digest("hex").slice(0,16)};
    const cipher=createCipheriv("aes-256-gcm",key,iv);cipher.setAAD(Buffer.from(JSON.stringify(header)));
    const {child,done}=client(config,"mariadb-dump",["--single-transaction","--quick","--skip-lock-tables","--skip-add-locks","--hex-blob","--default-character-set=utf8mb4","--routines","--events",config.database]);child.stdin.end();
    await Promise.all([pipeline(child.stdout,createGzip(),cipher,createWriteStream(file,{flags:"wx",mode:0o600})),done]);
    const after=await snapshot(connection);
    if(JSON.stringify(before)!==JSON.stringify(after))throw Error("Data berubah saat pencadangan. Ulangi backup ketika aktivitas penulisan berhenti.");
    const metadata={header,iv:iv.toString("hex"),tag:cipher.getAuthTag().toString("hex"),cipherSha256:await hashFile(file),tables:before};
    const manifest=path.join(directory,"manifest.json");await fs.writeFile(manifest,JSON.stringify(metadata,null,2),{flag:"wx",mode:0o600});
    return {manifest,tables:Object.keys(before).length,counts:Object.fromEntries(Object.entries(before).map(([name,value])=>[name,value.rows]))};
  }catch(error){await fs.unlink(file).catch(()=>{});throw error}finally{await connection.end()}
}
export async function readBackup(manifest){
  const metadata=JSON.parse(await fs.readFile(manifest,"utf8"));const key=await backupKey();
  if(metadata.header?.format!=="nemuloker-db-v1"||metadata.header.keyId!==createHash("sha256").update(key).digest("hex").slice(0,16))throw Error("Kunci atau format cadangan tidak sesuai.");
  if(!/^[a-f0-9]{24}$/i.test(metadata.iv)||!/^[a-f0-9]{32}$/i.test(metadata.tag))throw Error("Metadata cadangan tidak valid.");
  const file=path.join(path.dirname(manifest),"database.sql.gz.aes");
  if((await fs.stat(file)).size>128*1024*1024)throw Error("Cadangan terlalu besar untuk uji pemulihan lokal ini.");
  if(await hashFile(file)!==metadata.cipherSha256)throw Error("Berkas cadangan berubah atau rusak.");
  const decipher=createDecipheriv("aes-256-gcm",key,Buffer.from(metadata.iv,"hex"));decipher.setAAD(Buffer.from(JSON.stringify(metadata.header)));decipher.setAuthTag(Buffer.from(metadata.tag,"hex"));
  // Authentication completes before any SQL reaches the restore connection.
  const compressed=Buffer.concat([decipher.update(await fs.readFile(file)),decipher.final()]);
  return {metadata,sql:gunzipSync(compressed,{maxOutputLength:256*1024*1024})};
}
export async function withScratch(kind,action){
  if(!/^(restore|migrate|cleanup)$/.test(kind))throw Error("Jenis database uji tidak valid.");
  const adminConfig=await connectionConfig(true),admin=await mariadb.createConnection(adminConfig),token=randomUUID().replaceAll("-","").slice(0,12);
  const name="test_nemuloker_"+kind+"_"+Date.now()+"_"+token,user="nemu_"+token,password=randomBytes(24).toString("base64url");let created=false,userCreated=false;
  const safe=()=>{if(!/^test_nemuloker_(restore|migrate|cleanup)_\d+_[a-f0-9]{12}$/.test(name)||name===liveName())throw Error("Target database uji tidak aman.")};
  try{safe();await admin.query("CREATE DATABASE "+identifier(name)+" CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");created=true;
    await admin.query("CREATE USER ?@'127.0.0.1' IDENTIFIED BY ?",[user,password]);userCreated=true;
    await admin.query("GRANT ALL PRIVILEGES ON "+identifier(name)+".* TO ?@'127.0.0.1'",[user]);
    const config={...adminConfig,database:name,user,password};return await action(config,admin);
  }finally{try{safe();if(created)await admin.query("DROP DATABASE "+identifier(name));if(userCreated)await admin.query("DROP USER ?@'127.0.0.1'",[user])}finally{await admin.end()}}
}
export async function restoreInto(config,manifest){
  if(config.database===liveName()||!/^test_nemuloker_restore_\d+_[a-f0-9]{12}$/.test(config.database))throw Error("Pemulihan hanya diizinkan ke database uji baru.");
  const {metadata,sql}=await readBackup(manifest);
  const {child,done}=client(config,"mariadb",["--binary-mode","--default-character-set=utf8mb4",config.database]);child.stdout.resume();child.stdin.end(sql);await done;
  const connection=await mariadb.createConnection(config);try{const restored=await snapshot(connection);if(JSON.stringify(restored)!==JSON.stringify(metadata.tables))throw Error("Jumlah atau checksum data hasil pemulihan berbeda.");return {tables:Object.keys(restored).length,counts:Object.fromEntries(Object.entries(restored).map(([name,value])=>[name,value.rows]))}}finally{await connection.end()}
}
export async function verifyBackup(manifest){return withScratch("restore",config=>restoreInto(config,manifest))}
export function databaseUrl(config){const url=new URL(process.env.DATABASE_URL);url.username=config.user;url.password=config.password;url.pathname="/"+config.database;return url.href}
export async function prisma(args,config,configFile=path.join(sourceRoot,"prisma.config.ts")){
  const url=config?databaseUrl(config):process.env.DATABASE_URL;
  const child=spawn(process.execPath,[path.join(projectRoot,"node_modules/prisma/build/index.js"),...args,"--config",configFile],{cwd:projectRoot,windowsHide:true,env:{...process.env,DATABASE_URL:url,JITI_FS_CACHE:"0",CHECKPOINT_DISABLE:"1",PRISMA_HIDE_UPDATE_MESSAGE:"1"},stdio:["ignore","pipe","pipe"]});
  let output="";for(const stream of [child.stdout,child.stderr])stream.on("data",chunk=>{output+=String(chunk)});
  const code=await new Promise((resolve,reject)=>{child.once("error",()=>reject(Error("Prisma CLI belum dapat dijalankan.")));child.once("close",resolve)});
  output=output.replace(/mysql:\/\/[^\s"']+/g,"[DATABASE_URL]");if(config?.password)output=output.replaceAll(config.password,"[redacted]");
  return {code,output};
}
export async function seed(config){
  const child=spawn(process.execPath,[path.join(sourceRoot,"scripts/seed.mjs")],{cwd:projectRoot,windowsHide:true,env:{...process.env,DATABASE_URL:databaseUrl(config)},stdio:["ignore","pipe","pipe"]});
  let output="";for(const stream of [child.stdout,child.stderr])stream.on("data",chunk=>{output+=String(chunk)});
  const code=await new Promise((resolve,reject)=>{child.once("error",()=>reject(Error("Seed belum dapat dijalankan.")));child.once("close",resolve)});
  output=output.replace(/mysql:\/\/[^\s"']+/g,"[DATABASE_URL]").replaceAll(config.password,"[redacted]");
  return {code,output};
}
