import { test } from "vitest";
import assert from "node:assert/strict";
import * as api from "../lib/domain";
import { domainCases } from "./domain-cases.mjs";
domainCases(test, assert, api);

test("F10 alasan cocok mencantumkan opsi alternatif yang seluruh sifnya tercakup", () => {
  const shifts = [
    [{ day: 0, start: 540, end: 720 }],
    [{ day: 5, start: 780, end: 1020 }],
  ];
  const text = api.scheduleReason({ shifts, complete: true }, [
    { day: 5, start: 780, end: 1020 },
  ]);
  assert.match(text, /Sabtu 13.00–17.00/);
  assert.doesNotMatch(text, /Senin/);
});

test("F10 alasan bentrok menunjuk rentang yang belum tercakup", () => {
  assert.match(
    api.scheduleReason(
      { shifts: [[{ day: 0, start: 540, end: 720 }]], complete: true },
      [{ day: 0, start: 720, end: 900 }],
    ),
    /Senin 09.00–12.00/,
  );
  assert.match(
    api.scheduleReason({ shifts: [], complete: false }, []),
    /Isi waktu luang/,
  );
});

test("F10 opsi sif lama yang kosong tetap meminta konfirmasi", () => {
  const job = {shifts:[[]],complete:true};
  const free = [{day:0,start:540,end:720}];
  assert.equal(api.schedule(job,free), "Perlu konfirmasi");
  assert.match(api.scheduleReason(job,free), /belum lengkap/);
});
