import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";
import { databaseConnectionConfig } from "./database-config.mjs";
const require = createRequire(join(process.cwd(), "package.json"));
const config = databaseConnectionConfig();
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
export async function transaction(fn, options) {
  if (prisma) return prisma.$transaction((tx) => fn(executor(tx, false)), options);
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
