import {connectionConfig,prisma} from "./database-core.mjs";
const args=process.argv.slice(2);
try{
  if(args.length!==2||args[0]!=="migrate"||!["deploy","status"].includes(args[1]))throw Error("Gunakan migrate deploy atau migrate status melalui skrip ini.");
  const result=await prisma(args,await connectionConfig(true));process.stdout.write(result.output);process.exitCode=result.code;
}catch(error){console.error(error.message);process.exitCode=1}
