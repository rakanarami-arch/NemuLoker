import {betterAuth} from "better-auth";
import {createHmac} from "node:crypto";
import {APIError} from "better-auth/api";
import {sendAccountMail} from "./account-mail.mjs";
import {applicantAccountAllowed,demoAccountsEnabled,isDemoEmail} from "../lib/account-policy.mjs";
const roleError=()=>new APIError("FORBIDDEN",{message:"Gunakan jalur masuk yang sesuai dengan akunmu."});
export function createApplicantAuth({database,findUser,env=process.env,sendMail=sendAccountMail}){
if((env.BETTER_AUTH_SECRET||"").length<32)throw Error("Atur rahasia autentikasi minimal 32 karakter sebelum memakai akun pelamar.");
const applicantAuth=betterAuth({
  database,
  baseURL:env.BETTER_AUTH_URL,basePath:"/api/pelamar-auth",
  secret:createHmac("sha256",env.BETTER_AUTH_SECRET||"").update("nemuloker-applicant-auth-v1").digest("hex"),
  trustedOrigins:[env.BETTER_AUTH_URL],logger:{disabled:true},
  emailAndPassword:{enabled:true,minPasswordLength:12,maxPasswordLength:128,requireEmailVerification:!demoAccountsEnabled(env),autoSignIn:false,resetPasswordTokenExpiresIn:1800,revokeSessionsOnPasswordReset:true,
    sendResetPassword:async({user,url})=>{if(user.role==="applicant"&&!isDemoEmail(user.email))await sendMail({to:user.email,url,kind:"reset"})},
    onExistingUserSignUp:async({user})=>{if(user.role==="applicant"&&!user.emailVerified&&!isDemoEmail(user.email))await applicantAuth.api.sendVerificationEmail({body:{email:user.email,callbackURL:new URL("/masuk?terverifikasi=1",env.BETTER_AUTH_URL).href}})},
  },
  emailVerification:{sendOnSignUp:true,sendOnSignIn:false,autoSignInAfterVerification:false,expiresIn:3600,
    sendVerificationEmail:async({user,url})=>{if(user.role==="applicant"&&!isDemoEmail(user.email))await sendMail({to:user.email,url,kind:"verify"})},
    beforeEmailVerification:async user=>{if(user.role!=="applicant"||isDemoEmail(user.email))throw roleError()},
  },
  user:{additionalFields:{role:{type:"string",defaultValue:"applicant",input:false}},deleteUser:{enabled:true,beforeDelete:async user=>{if(user.role!=="applicant")throw roleError()}}},
  advanced:{cookiePrefix:"nemu_applicant"},session:{expiresIn:7*86400,updateAge:86400,freshAge:1800,cookieCache:{enabled:false}},
  databaseHooks:{user:{create:{before:async user=>{if(isDemoEmail(user.email)&&!demoAccountsEnabled(env))throw roleError()}}},session:{create:{before:async session=>{const user=await findUser(session.userId);if(!applicantAccountAllowed(user,env))throw new APIError("FORBIDDEN",{message:"Verifikasi akun pelamar atau gunakan akun demo yang masih aktif.",code:"EMAIL_NOT_VERIFIED"})}}}},
  rateLimit:{enabled:true,max:100,window:60,customRules:{
    "/sign-in/email":{window:60,max:40},"/sign-up/email":{window:60,max:20},
    "/request-password-reset":{window:60,max:20},"/send-verification-email":{window:60,max:20},
    "/change-password":{window:60,max:10},
  }},
});
return applicantAuth;
}
