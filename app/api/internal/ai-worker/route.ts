import {workerRequest} from "@/runtime/ai-worker-route.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=240;
export async function GET(req:Request){return workerRequest(req)}
export async function POST(req:Request){return workerRequest(req)}
