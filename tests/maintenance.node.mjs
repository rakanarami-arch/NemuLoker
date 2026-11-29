import test from "node:test";
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {startMaintenance} from "../runtime/maintenance.mjs";

test("maintenance berjalan saat mulai, berkala, tunggal, dan tidak tumpang tindih",async()=>{
  let count=0,active=0,maxActive=0;
  const execute=async()=>{count++;active++;maxActive=Math.max(maxActive,active);await delay(35);active--};
  const stop=startMaintenance({execute,intervalMs:10});
  try{assert.equal(startMaintenance({execute,intervalMs:10}),stop);await delay(95);assert.ok(count>=2);assert.equal(maxActive,1)}finally{stop()}
  const atStop=count;await delay(50);assert.equal(count,atStop);
});
test("kegagalan maintenance ditangani dan percobaan berikutnya tetap berjalan",async()=>{
  let calls=0,reports=0;
  const stop=startMaintenance({execute:async()=>{calls++;if(calls===1)throw Error("detail privat tidak boleh dicetak")},intervalMs:10,report:()=>{reports++}});
  try{await delay(45);assert.ok(calls>=2);assert.equal(reports,1)}finally{stop()}
});
