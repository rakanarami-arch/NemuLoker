import {betterAuth} from "better-auth";
import {prismaAdapter} from "better-auth/adapters/prisma";
import {createHmac} from "node:crypto";
import {APIError} from "better-auth/api";
import {prisma} from "./database.mjs";
import {sendAccountMail} from "./account-mail.mjs";
const roleError=()=>new APIError("FORBIDDEN",{message:"Gunakan jalur masuk yang sesuai dengan akunmu."});
if((process.env.BETTER_AUTH_SECRET||"").length<32)throw Error("Atur rahasia autentikasi minimal 32 karakter sebelum memakai akun pelamar.");
export const applicantAuth=betterAuth({
  database:prismaAdapter(prisma,{provider:"mysql",transaction:true}),
  baseURL:process.env.BETTER_AUTH_URL,basePath:"/api/pelamar-auth",
  secret:createHmac("sha256",process.env.BETTER_AUTH_SECRET||"").update("nemuloker-applicant-auth-v1").digest("hex"),
  trustedOrigins:[process.env.BETTER_AUTH_URL],logger:{disabled:true},
  emailAndPassword:{enabled:true,minPasswordLength:12,maxPasswordLength:128,requireEmailVerification:true,autoSignIn:false,resetPasswordTokenExpiresIn:1800,revokeSessionsOnPasswordReset:true,
    sendResetPassword:async({user,url})=>{if(user.role==="applicant")await sendAccountMail({to:user.email,url,kind:"reset"})},
    onExistingUserSignUp:async({user})=>{if(user.role==="applicant"&&!user.emailVerified)await applicantAuth.api.sendVerificationEmail({body:{email:user.email,callbackURL:new URL("/masuk?terverifikasi=1",process.env.BETTER_AUTH_URL).href}})},
  },
  emailVerification:{sendOnSignUp:true,sendOnSignIn:false,autoSignInAfterVerification:false,expiresIn:3600,
    sendVerificationEmail:async({user,url})=>{if(user.role==="applicant")await sendAccountMail({to:user.email,url,kind:"verify"})},
    beforeEmailVerification:async user=>{if(user.role!=="applicant")throw roleError()},
  },
  user:{additionalFields:{role:{type:"string",defaultValue:"applicant",input:false}},deleteUser:{enabled:true,beforeDelete:async user=>{if(user.role!=="applicant")throw roleError()}}},
  advanced:{cookiePrefix:"nemu_applicant"},session:{expiresIn:7*86400,updateAge:86400,freshAge:1800,cookieCache:{enabled:false}},
  databaseHooks:{session:{create:{before:async session=>{const user=await prisma.user.findUnique({where:{id:session.userId}});if(user?.role!=="applicant"||!user.emailVerified)throw roleError()}}}},
  rateLimit:{enabled:true,max:100,window:60,customRules:{
    "/sign-in/email":{window:60,max:40},"/sign-up/email":{window:60,max:20},
    "/request-password-reset":{window:60,max:20},"/send-verification-email":{window:60,max:20},
    "/change-password":{window:60,max:10},
  }},
});
export async function applicantSession(headers){
  const session=await applicantAuth.api.getSession({headers});
  return session?.user.role==="applicant"&&session.user.emailVerified?session:null;
}
