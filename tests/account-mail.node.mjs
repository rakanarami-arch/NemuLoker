import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {mailMode,sendAccountMail} from "../runtime/account-mail.mjs";
const keys=["BETTER_AUTH_URL","NEMU_MAIL_MODE","RESEND_API_KEY","NEMU_MAIL_FROM","NEMU_MAIL_OUTBOX"];
async function configured(values,fn){const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));try{for(const key of keys)delete process.env[key];Object.assign(process.env,values);await fn()}finally{for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key]}}}
test("mode lokal hanya tersedia pada origin loopback",async()=>configured({BETTER_AUTH_URL:"http://127.0.0.1:3000"},async()=>{assert.equal(mailMode(),"local");process.env.BETTER_AUTH_URL="https://nemu.example.test";assert.equal(mailMode(),"disabled");process.env.NEMU_MAIL_MODE="local";assert.equal(mailMode(),"disabled")}));
test("pesan demo disimpan privat dan tidak dikirim melalui jaringan",async()=>{
  const folder=path.resolve(".env.account-verification/mail-unit-"+randomUUID());
  await configured({BETTER_AUTH_URL:"http://127.0.0.1:3000",NEMU_MAIL_MODE:"local",NEMU_MAIL_OUTBOX:folder},async()=>{
    await sendAccountMail({to:"rekaan@example.test",url:"http://127.0.0.1:3000/api/pelamar-auth/verify-email?token=fixture",kind:"verify"});
    const files=await fs.readdir(folder);assert.equal(files.length,1);const message=JSON.parse(await fs.readFile(path.join(folder,files[0]),"utf8"));assert.equal(message.to,"rekaan@example.test");assert.match(message.text,/Berlaku 1 jam/);await fs.unlink(path.join(folder,files[0]));await fs.rmdir(folder);
  });
});
test("tautan email dari origin lain ditolak",async()=>configured({BETTER_AUTH_URL:"http://localhost:3000"},async()=>{await assert.rejects(sendAccountMail({to:"rekaan@example.test",url:"https://example.test/verify",kind:"verify"}),/tidak sesuai/)}));
test("pengiriman Resend memakai payload resmi tanpa mengirim data profil atau CV",async()=>configured({BETTER_AUTH_URL:"https://nemu.example.test",NEMU_MAIL_MODE:"resend",RESEND_API_KEY:"fixture-key",NEMU_MAIL_FROM:"Nemu <rekaan@example.test>"},async()=>{
  const original=globalThis.fetch;let captured;
  try{globalThis.fetch=async(url,options)=>{captured={url,options};return new Response('{"id":"fixture"}',{status:200})};await sendAccountMail({to:"pelamar@example.test",url:"https://nemu.example.test/reset?token=fixture",kind:"reset"});assert.equal(captured.url,"https://api.resend.com/emails");assert.equal(captured.options.headers.Authorization,"Bearer fixture-key");const body=JSON.parse(captured.options.body);assert.deepEqual(Object.keys(body).sort(),["from","subject","text","to"]);assert.deepEqual(body.to,["pelamar@example.test"])}finally{globalThis.fetch=original}
}));
test("kegagalan provider tidak membocorkan respons atau kunci",async()=>configured({BETTER_AUTH_URL:"https://nemu.example.test",NEMU_MAIL_MODE:"resend",RESEND_API_KEY:"fixture-key",NEMU_MAIL_FROM:"rekaan@example.test"},async()=>{
  const original=globalThis.fetch;
  try{globalThis.fetch=async()=>new Response("private provider details",{status:503});await assert.rejects(sendAccountMail({to:"pelamar@example.test",url:"https://nemu.example.test/reset",kind:"reset"}),error=>!error.message.includes("fixture-key")&&!error.message.includes("private provider"))}finally{globalThis.fetch=original}
}));
