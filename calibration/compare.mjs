import fs from "node:fs/promises";
import path from "node:path";
import {parseReview,compare,csv} from "./core.mjs";
const args=process.argv.slice(2),runIndex=args.indexOf("--run");
if(runIndex<0||!args[runIndex+1])throw Error("Gunakan --run <run.json> dan opsional --reviewer <penilai.csv> (dua kali)");
const runFile=path.resolve(args[runIndex+1]),reviewFiles=args.flatMap((value,i)=>value==="--reviewer"?[args[i+1]]:[]);
if(reviewFiles.some(f=>!f)||new Set(reviewFiles.map(f=>path.resolve(f))).size!==reviewFiles.length)throw Error("Path penilai kosong atau ganda");
const run=JSON.parse(await fs.readFile(runFile,"utf8"));
const reviews=await Promise.all(reviewFiles.map(async(file,i)=>parseReview(await fs.readFile(file,"utf8"),"penilai-"+(i+1))));
const report=compare(run,reviews),output=path.join(path.dirname(runFile),"comparison.json");
await fs.writeFile(output,JSON.stringify(report,null,2)+"\n");
await fs.writeFile(path.join(path.dirname(runFile),"comparison.csv"),csv([
  ["criterion_id","criterion","joint_numeric_pairs","MAE_0_to_4","weighted_MAE","exact_agreement"],
  ...report.perCriterion.map(c=>[c.id,c.name,c.count,c.mae,c.weightedMae,c.exactAgreement]),
]));
console.log(JSON.stringify({status:report.status,accuracyApproved:report.accuracyApproved,modelCases:report.model,reviewers:report.reviewers,numericComparison:report.jointNumericMetrics,interRater:report.interRater,report:output},null,2));
