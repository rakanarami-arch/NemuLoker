import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const url = new URL(process.env.DATABASE_URL);
const config = {
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.slice(1),
  connectionLimit: 8,
  connectTimeout: 3000,
  acquireTimeout: 5000,
  ...(process.env.DATABASE_TLS === "1" ? { ssl: { rejectUnauthorized: true, ...(process.env.DATABASE_TLS_CA_FILE ? { ca: readFileSync(process.env.DATABASE_TLS_CA_FILE, "utf8") } : {}) } } : {}),
};
let prisma;
let pool;
if (process.env.LOCAL_MYSQL2_PATH) {
  if (!["localhost", "127.0.0.1"].includes(config.host))
    throw Error("Database pengujian harus lokal.");
  pool = require(process.env.LOCAL_MYSQL2_PATH).createPool({
    ...config,
    timezone: "Z",
  });
} else {
  const { PrismaMariaDb } = require("@prisma/adapter-mariadb");
  const { PrismaClient } = require("@prisma/client");
  prisma = new PrismaClient({ adapter: new PrismaMariaDb(config) });
}
export { prisma };
function executor(client, native) {
  return {
    rows: async (sql, params = []) =>
      native
        ? (await client.execute(sql, params))[0]
        : client.$queryRawUnsafe(sql, ...params),
    run: async (sql, params = []) =>
      native
        ? (await client.execute(sql, params))[0].affectedRows
        : client.$executeRawUnsafe(sql, ...params),
  };
}
export const db = executor(pool ?? prisma, !!pool);
export async function transaction(fn) {
  if (prisma) return prisma.$transaction((tx) => fn(executor(tx, false)));
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const v = await fn(executor(c, true));
    await c.commit();
    return v;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}
export async function disconnect() {
  if (pool) await pool.end();
  else await prisma.$disconnect();
}
