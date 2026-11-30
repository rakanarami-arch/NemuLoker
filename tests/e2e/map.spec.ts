import { test, expect } from "@playwright/test";

test("F11 atribusi peta mempertahankan teks tanpa atribut event berbahaya", async ({ page }) => {
  const origin = process.env.NEMU_TEST_ORIGIN || "http://127.0.0.1:3000";
  await page.addInitScript(() => Object.assign(window, { nemuAttributionXss: 0 }));
  await page.route("https://tiles.openfreemap.org/**", route => route.abort());
  await page.route("https://tiles.openfreemap.org/styles/liberty", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      version: 8,
      sources: {
        attributionTest: {
          type: "geojson",
          data: { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [107.6093, -6.9175] } }] },
          attribution: 'Atribusi uji keamanan <details open onload="window.nemuAttributionXss=1" ontoggle="window.nemuAttributionXss=1">konten tidak dipercaya</details><a href="#uji" onload="window.nemuAttributionXss=1" onclick="window.nemuAttributionXss=1">tautan uji</a>',
        },
      },
      layers: [{ id: "attribution-test", type: "circle", source: "attributionTest" }],
    }),
  }));
  try {
    expect((await page.request.post("/api/profil", {
      headers: { Origin: origin },
      multipart: { action: "save", age: "17", education: "siswa" },
    })).status()).toBe(200);
    await page.goto("/lowongan/demo-01");
    await page.getByRole("button", { name: "Peta Kota Bandung", exact: true }).click();
    const attribution = page.locator(".maplibregl-ctrl-attrib");
    await expect(attribution).toContainText("Atribusi uji keamanan");
    await expect(attribution.locator("[onload], [ontoggle], [onclick]")).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { nemuAttributionXss: number }).nemuAttributionXss)).toBe(0);
  } finally {
    await page.request.post("/api/profil", { headers: { Origin: origin }, multipart: { action: "erase" } });
  }
});

test("F11 MapLibre nyata, pin, GPS bergerak dan ditutup", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  const origin = process.env.NEMU_TEST_ORIGIN || "http://127.0.0.1:3000";
  // The real renderer and vendor files run against a deterministic base style.
  await page.route("https://tiles.openfreemap.org/styles/liberty", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        version: 8,
        glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
        sources: {},
        layers: [
          {
            id: "land",
            type: "background",
            paint: { "background-color": "#e7f0f2" },
          },
        ],
      }),
    }),
  );
  await page.addInitScript(() => {
    const watch = navigator.geolocation.watchPosition.bind(
      navigator.geolocation,
    );
    const clear = navigator.geolocation.clearWatch.bind(navigator.geolocation);
    Object.assign(window, { gpsWatches: 0, gpsClears: 0 });
    navigator.geolocation.watchPosition = (...args) => {
      (window as unknown as { gpsWatches: number }).gpsWatches++;
      Object.assign(window, {
        emitGps: (accuracy: number) =>
          args[0]({
            coords: { latitude: -6.91, longitude: 107.61, accuracy },
            timestamp: Date.now(),
          } as GeolocationPosition),
      });
      return watch(...args);
    };
    navigator.geolocation.clearWatch = (id) => {
      (window as unknown as { gpsClears: number }).gpsClears++;
      clear(id);
    };
  });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: -6.9175,
    longitude: 107.6093,
    accuracy: 15,
  });
  await page.request.post("/api/profil", {
    headers: { Origin: origin },
    multipart: { action: "save", age: "17", education: "siswa" },
  });
  await page.goto("/lowongan/demo-01");
  await expect(page.locator(".maplibregl-canvas")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Peta Kota Bandung", exact: true })
    .click();
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Tampilkan lokasi saya", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { gpsWatches: number }).gpsWatches,
    ),
  ).toBe(0);
  await page.getByRole("button", { name: /Tampilkan pin / }).click();
  await page
    .getByRole("button", { name: "Tampilkan lokasi saya", exact: true })
    .click();
  await expect(page.getByText(/Akurasi sekitar 15 meter/)).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as { emitGps: (accuracy: number) => void }).emitGps(25),
  );
  await expect(page.getByText(/Akurasi sekitar 25 meter/)).toBeVisible({
    timeout: 20000,
  });
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(
    page.getByRole("button", { name: "Tampilkan lokasi saya", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { gpsClears: number }).gpsClears,
    ),
  ).toBeGreaterThan(0);
  await page.evaluate(() =>
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    }),
  );
  await page
    .getByRole("button", { name: "Tampilkan lokasi saya", exact: true })
    .click();
  await page.getByRole("button", { name: "Tutup peta", exact: true }).click();
  expect(
    await page.evaluate(
      () => (window as unknown as { gpsClears: number }).gpsClears,
    ),
  ).toBeGreaterThan(0);
  await page.request.post("/api/profil", {
    headers: { Origin: origin },
    multipart: { action: "erase" },
  });
});

test("F11 kegagalan penyedia tetap menyediakan alamat dan rute tujuan", async ({
  page,
}) => {
  const origin = process.env.NEMU_TEST_ORIGIN || "http://127.0.0.1:3000";
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.request.post("/api/profil", {
    headers: { Origin: origin },
    multipart: { action: "save", age: "17", education: "siswa" },
  });
  await page.goto("/lowongan/demo-01");
  await page
    .getByRole("button", { name: "Peta Kota Bandung", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Alamat penempatan" }),
  ).toBeVisible();
  const route = new URL(
    (await page
      .getByRole("link", { name: "Buka rute di Google Maps" })
      .getAttribute("href"))!,
  );
  expect(route.origin + route.pathname).toBe(
    "https://www.google.com/maps/dir/",
  );
  expect([...route.searchParams.keys()]).toEqual(["api", "destination"]);
  expect(route.searchParams.get("destination")).toBe("-6.9175,107.6093");
  await expect(page.getByText(/Peta tidak dapat dimuat/)).toBeVisible();
  await page.getByRole("button",{name:"Tutup peta",exact:true}).click();
  await page.request.post("/api/profil", {
    headers: { Origin: origin },
    multipart: { action: "erase" },
  });
});
