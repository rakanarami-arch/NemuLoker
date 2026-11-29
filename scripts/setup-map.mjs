import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const vendor = fileURLToPath(new URL("../public/vendor/", import.meta.url));
try {
  const dist = dirname(require.resolve("maplibre-gl"));
  await mkdir(vendor, { recursive: true });
  for (const filename of ["maplibre-gl.js", "maplibre-gl.css"]) {
    await copyFile(join(dist, filename), join(vendor, filename));
  }
  await copyFile(
    join(dist, "..", "LICENSE.txt"),
    join(vendor, "maplibre-LICENSE.txt"),
  );
  console.log("Aset MapLibre GL siap.");
} catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") throw error;
  console.warn(
    "Paket maplibre-gl belum terpasang. Daftar alamat tetap tersedia.",
  );
}
