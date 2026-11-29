export function domainCases(test, assert, api) {
  const { eligibility, schedule, matches, pay, ageOf } = api;
  const slot = { day: 5, start: 540, end: 720 },
    j = {
      status: "published",
      verified: true,
      channel: true,
      reviewedAt: new Date().toISOString(),
      deadline: null,
      min: 15,
      max: null,
      light: true,
      students: true,
      diploma: false,
      shifts: [[slot]],
      complete: true,
      title: "Admin",
      company: "Reka",
      kind: "Paruh waktu",
      city: "Kota Bandung",
      experience: "Tanpa pengalaman",
    };
  test("F02 usia 14/15/17/18, ijazah dan syarat pekerjaan ringan", () => {
    for (const age of [14, 15, 17, 18])
      assert.equal(!eligibility(j, { age, education: "siswa" }), age >= 15);
    const grad = { ...j, diploma: true, students: false };
    assert.match(eligibility(grad, { age: 17, education: "siswa" }), /lulus/);
    assert.equal(eligibility(grad, { age: 17, education: "lulusan" }), "");
    assert.match(
      eligibility({ ...grad, light: false }, { age: 17, education: "lulusan" }),
      /ringan/,
    );
    assert.match(eligibility(grad, { age: 18, education: "siswa" }), /lulus/);
    assert.equal(
      ageOf({ age: 18, birth: "2010-11-26" }, new Date("2026-11-25T17:00:00Z")),
      16,
    );
  });
  test("F02–04 status lebih dahulu, batas tujuh hari, tenggat, data kosong", () => {
    assert.match(eligibility({ ...j, status: "closed" }, {}), /ditutup/);
    assert.match(
      eligibility(
        { ...j, reviewedAt: "2026-01-01T00:00:00Z" },
        {},
        new Date("2026-01-08T00:00:00Z"),
      ),
      /berakhir/,
    );
    assert.match(eligibility({ ...j, deadline: "2001-01-01" }, {}), /berakhir/);
    assert.match(eligibility(j, {}), /Lengkapi/);
    assert.notEqual(pay({ amount: 0 }), pay({ amount: null }));
  });
  test("F10 semua rentang, alternatif, rentang bersambung, lintas akhir minggu", () => {
    const night = { day: 6, start: 1380, end: 60 },
      free = [
        { day: 6, start: 1380, end: 0 },
        { day: 0, start: 0, end: 60 },
      ];
    assert.equal(schedule({ ...j, shifts: [[night]] }, free), "Jadwal cocok");
    assert.equal(schedule({ ...j, shifts: [[slot, night]] }, free), "Bentrok");
    assert.equal(
      schedule({ ...j, shifts: [[slot], [night]] }, free),
      "Jadwal cocok",
    );
    assert.equal(schedule(j, [{ ...slot, start: 720, end: 780 }]), "Bentrok");
    assert.equal(schedule(j, []), "Perlu konfirmasi");
    assert.equal(schedule({ ...j, complete: false }, free), "Perlu konfirmasi");
  });
  test("F01 ambil irisan kata kunci, kota, jenis, pengalaman dan jadwal", () => {
    const f = {
      q: "reKA",
      kota: j.city,
      jenis: j.kind,
      pemula: "1",
      cocok: "1",
    };
    assert.equal(matches(j, { slots: [slot] }, f), true);
    assert.equal(matches(j, {}, f), false);
    assert.equal(
      matches(j, { slots: [slot] }, { ...f, kota: "Kota Cimahi" }),
      false,
    );
  });
}
