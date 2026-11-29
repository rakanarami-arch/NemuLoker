import { disconnect } from "../runtime/database.mjs";
import {runCleanup} from "../runtime/cleanup.mjs";
try {
  const result=await runCleanup();
  console.log(JSON.stringify(result));
} finally {
  await disconnect();
}
