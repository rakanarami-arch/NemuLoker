import { randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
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
    let confirmed=false;
    if(process.argv.includes("--ensure")){
      const existing=await prisma.user.findUnique({where:{email},include:{accountRows:true}});
      if(existing){
        const credential=existing.accountRows.find(account=>account.providerId==="credential");
        if(existing.role!=="curator"||!credential?.password||!await verifyPassword({hash:credential.password,password}))throw Error("Akun yang ada tidak sesuai dengan kredensial demo. Tidak ada akun yang diubah.");
        confirmed=true;
      }
    }
    if(!confirmed){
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
    }
    console.log(
      "Akun kurator dibuat atau kredensialnya dikonfirmasi. Daftarkan autentikator saat login pertama.",
    );
  }
} catch(error) {
  const code=typeof error?.code==="string"&&/^P\d{4}$/.test(error.code)?error.code:"UNAVAILABLE";
  console.error("NEMU_ADMIN_ERROR:"+code);
  process.exitCode=1;
} finally {
  await disconnect();
}
