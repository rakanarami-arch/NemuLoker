import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma, disconnect } from "../runtime/database.mjs";
const email = process.env.NEMU_ADMIN_EMAIL?.trim().toLowerCase();
if (!email) throw Error("Isi NEMU_ADMIN_EMAIL.");
try {
  if (process.argv.includes("--revoke")) {
    await prisma.$transaction([
      prisma.user.update({ where: { email }, data: { role: "disabled" } }),
      prisma.session.deleteMany({ where: { user: { email } } }),
    ]);
  } else {
    const password = process.env.NEMU_ADMIN_PASSWORD;
    if (!password || password.length < 14)
      throw Error("Gunakan sandi minimal 14 karakter.");
    const id = randomUUID();
    await prisma.user.create({
      data: {
        id,
        email,
        name: "Kurator",
        role: "curator",
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        accountRows: {
          create: {
            id: randomUUID(),
            accountId: id,
            providerId: "credential",
            password: await hashPassword(password),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
      },
    });
    console.log(
      "Akun kurator dibuat. Daftarkan autentikator saat login pertama.",
    );
  }
} finally {
  await disconnect();
}
