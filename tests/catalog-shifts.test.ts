import { test, expect } from "vitest";
import { loadCatalogShifts } from "../lib/catalog-shifts";

test("catalog preserves alternative shifts, multiple days, empty options and job ownership", async () => {
  const result = await loadCatalogShifts({ rows: async () => [
    {jobId:"a",optionId:"first",dayIndex:0,startMinute:540,endMinute:720},
    {jobId:"a",optionId:"first",dayIndex:2,startMinute:540,endMinute:720},
    {jobId:"a",optionId:"second",dayIndex:5,startMinute:780,endMinute:1020},
    {jobId:"b",optionId:"empty",dayIndex:null,startMinute:null,endMinute:null},
    {jobId:"c",optionId:"other",dayIndex:1,startMinute:480,endMinute:600},
  ] });
  expect(result.get("a")).toEqual([
    [{day:0,start:540,end:720},{day:2,start:540,end:720}],
    [{day:5,start:780,end:1020}],
  ]);
  expect(result.get("b")).toEqual([[]]);
  expect(result.get("c")).toEqual([[{day:1,start:480,end:600}]]);
  expect(result.get("missing")).toBeUndefined();
});

test("empty shift catalog remains empty", async () => {
  expect((await loadCatalogShifts({rows:async()=>[]})).size).toBe(0);
});
