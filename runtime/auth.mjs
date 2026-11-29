import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { twoFactor } from "better-auth/plugins";
import { prisma } from "./database.mjs";
import {APIError} from "better-auth/api";
export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "mysql" }),
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [process.env.BETTER_AUTH_URL],
  emailAndPassword: { enabled: true, disableSignUp: true },
  plugins: [
    twoFactor({
      issuer: "NemuLoker",
      backupCodeOptions: { storeBackupCodes: "encrypted" },
    }),
  ],
  advanced: { cookiePrefix: "nemu_admin" },
  databaseHooks:{session:{create:{before:async session=>{const user=await prisma.user.findUnique({where:{id:session.userId}});if(user?.role!=="curator")throw new APIError("FORBIDDEN",{message:"Akses kurator tidak tersedia."})}}}},
  session: { expiresIn: 1800, updateAge: 300, cookieCache: { enabled: false } },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "disabled", input: false },
    },
  },
  rateLimit: { enabled: true, max: 25, window: 60 },
});
