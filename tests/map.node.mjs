import test from "node:test";
import assert from "node:assert/strict";
import { publicMapJob, routeToJob } from "../lib/map.ts";
import { watchDevice } from "../lib/map-location.ts";
import { jobPoints } from "../lib/map-client.ts";

test("F11 timeout setelah posisi pertama tetap menerima pembaruan dan berhenti saat izin dicabut", () => {
  let fix,
    error,
    cleared = 0,
    updates = 0,
    failed = 0;
  const provider = {
    watchPosition(ok, fail) {
      fix = ok;
      error = fail;
      return 7;
    },
    clearWatch() {
      cleared++;
    },
  };
  const stop = watchDevice(
    provider,
    () => updates++,
    () => failed++,
  );
  fix({ coords: { latitude: -6.9, longitude: 107.6 } });
  error({ code: 3 });
  fix({ coords: { latitude: -6.91, longitude: 107.61 } });
  assert.equal(updates, 2);
  assert.equal(cleared, 0);
  error({ code: 1 });
  assert.equal(cleared, 1);
  assert.equal(failed, 1);
  stop();
  fix({ coords: { latitude: -6.92, longitude: 107.62 } });
  assert.equal(updates, 2);
});

const placement = {
  id: "demo-1",
  title: "Petugas pendaftaran",
  address: "Ruang pamer rekaan, pusat kota",
  city: "Kota Bandung",
  lat: -6.9175,
  lng: 107.6093,
  confirmed: true,
  company: "Sanggar rekaan",
};
test("F11 menahan kota lain, koordinat tertukar, alamat kosong dan titik belum pasti", () => {
  for (const changes of [
    { city: "Kabupaten Bandung" },
    { city: "Kota Cimahi" },
    { lat: 107.6093, lng: -6.9175 },
    { lat: -6.9175, lng: 108.1 },
    { address: "  " },
    { confirmed: false },
    { lat: null },
  ])
    assert.equal(publicMapJob({ ...placement, ...changes }), null);
});
test("F11 dua cabang mempertahankan ID, urutan koordinat dan hanya tujuan publik untuk rute", () => {
  const second = {
    ...placement,
    id: "demo-2",
    address: "Loket rekaan kedua",
    lng: 107.6098,
    lat: -6.9097,
  };
  const pins = [placement, second].map((job) =>
    publicMapJob({ ...job, secret: "rahasia" }),
  );
  assert.deepEqual(
    jobPoints(pins).features.map((f) => [
      f.properties.id,
      f.geometry.coordinates,
    ]),
    [
      ["demo-1", [107.6093, -6.9175]],
      ["demo-2", [107.6098, -6.9097]],
    ],
  );
  assert.equal(pins[1].address, second.address);
  assert.equal("secret" in pins[0], false);
  const route = new URL(routeToJob(pins[1]));
  assert.deepEqual(
    [...route.searchParams],
    [
      ["api", "1"],
      ["destination", "-6.9097,107.6098"],
    ],
  );
});
test("F11 GPS bergerak, berhenti sekali dan mengabaikan pembaruan tertunda", () => {
  let update;
  const cleared = [];
  const received = [];
  const stop = watchDevice(
    {
      watchPosition: (callback) => {
        update = callback;
        return 0;
      },
      clearWatch: (handle) => cleared.push(handle),
    },
    (p) => received.push(p),
    () => assert.fail("denied"),
  );
  update({ lat: 1 });
  update({ lat: 2 });
  stop();
  stop();
  update({ lat: 3 });
  assert.deepEqual(received, [{ lat: 1 }, { lat: 2 }]);
  assert.deepEqual(cleared, [0]);
});
test("F11 izin ditolak menghentikan pemantauan dan membuka jalur pemulihan", () => {
  let deny;
  let count = 0;
  const cleared = [];
  const stop = watchDevice(
    {
      watchPosition: (_, error) => {
        deny = error;
        return 2;
      },
      clearWatch: (handle) => cleared.push(handle),
    },
    () => assert.fail("unexpected GPS"),
    () => count++,
  );
  deny();
  stop();
  assert.equal(count, 1);
  assert.deepEqual(cleared, [2]);
});
