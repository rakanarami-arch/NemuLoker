import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Shared by the runtime driver and Prisma Migrate: neither may silently drop TLS.
export function databaseTarget(env = process.env, value = env.DATABASE_URL) {
  let url;
  try {
    url = new URL(value);
    if (url.protocol !== "mysql:" || !url.hostname || !url.username || !url.password || url.pathname.length < 2)
      throw Error();
    decodeURIComponent(url.username);
    decodeURIComponent(url.password);
    decodeURIComponent(url.pathname.slice(1));
  } catch {
    throw Error("DATABASE_URL harus berupa mysql:// dengan host, kredensial, dan nama database yang valid.");
  }
  const tidb = url.hostname.endsWith(".tidbcloud.com");
  const strict = url.searchParams.get("sslaccept") === "strict";
  if (env.DATABASE_TLS && !["0", "1"].includes(env.DATABASE_TLS))
    throw Error("DATABASE_TLS harus 0 atau 1.");
  if ((tidb || strict) && env.DATABASE_TLS === "0")
    throw Error("TiDB Cloud atau sslaccept=strict memerlukan TLS. Gunakan DATABASE_TLS=1.");
  const tls = tidb || strict || env.DATABASE_TLS === "1";
  if (tls && url.searchParams.has("sslaccept") && !strict)
    throw Error("Koneksi TLS memerlukan sslaccept=strict; sertifikat tidak boleh diabaikan.");
  if (tls && env.NODE_TLS_REJECT_UNAUTHORIZED === "0")
    throw Error("Hapus NODE_TLS_REJECT_UNAUTHORIZED=0 agar sertifikat TLS tetap diverifikasi.");
  return { url, tls, tidb };
}

export function databaseConnectionConfig(env = process.env) {
  const { url, tls, tidb } = databaseTarget(env);
  return {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: 8,
    connectTimeout: tidb ? 15000 : 3000,
    acquireTimeout: tidb ? 20000 : 5000,
    ...(tls ? {
      ssl: {
        rejectUnauthorized: true,
        minVersion: "TLSv1.2",
        servername: url.hostname,
        // TiDB Cloud uses public CAs trusted by Node; no local CA file is needed.
        ...(env.DATABASE_TLS_CA_FILE ? { ca: readFileSync(env.DATABASE_TLS_CA_FILE, "utf8") } : {}),
      },
    } : {}),
  };
}

export function migrationDatabaseUrl(env = process.env) {
  const { url, tls } = databaseTarget(env, env.DATABASE_MIGRATION_URL || env.DATABASE_URL);
  if (tls) {
    url.searchParams.set("sslaccept", "strict");
    if (env.DATABASE_TLS_CA_FILE && !url.searchParams.has("sslcert"))
      url.searchParams.set("sslcert", resolve(env.DATABASE_TLS_CA_FILE));
  }
  return url.toString();
}
