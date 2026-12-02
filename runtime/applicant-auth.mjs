import {prismaAdapter} from "better-auth/adapters/prisma";
import {prisma} from "./database.mjs";
import {createApplicantAuth} from "./applicant-auth-config.mjs";
import {applicantAccountAllowed} from "../lib/account-policy.mjs";
export const applicantAuth=createApplicantAuth({database:prismaAdapter(prisma,{provider:"mysql",transaction:true}),findUser:id=>prisma.user.findUnique({where:{id}})});
export async function applicantSession(headers){
  const session=await applicantAuth.api.getSession({headers});
  return applicantAccountAllowed(session?.user)?session:null;
}
