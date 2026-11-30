import "dotenv/config";
import {defineConfig} from "prisma/config";
import {migrationDatabaseUrl} from "./runtime/database-config.mjs";
export default defineConfig({schema:"prisma/schema.prisma",migrations:{path:"prisma/migrations"},datasource:{url:migrationDatabaseUrl()}});
