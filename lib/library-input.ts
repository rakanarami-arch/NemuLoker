import {z} from "zod";
import {journalStatuses,libraryLimit} from "./library-data";
const common={scope:z.string().regex(/^[a-f0-9]{64}$/),revision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)};
const id=z.string().trim().min(1).max(191);
const date=z.iso.datetime({offset:true}).refine(value=>Date.parse(value)<=Date.now(),"Tanggal belum berlaku.");
const saved=z.object({id,date}).strict();
const journey=z.object({id,date,status:z.enum(journalStatuses).default("Disiapkan")}).strict();
export const libraryInput=z.discriminatedUnion("action",[
  z.object({...common,action:z.literal("save"),id,saved:z.boolean()}).strict(),
  z.object({...common,action:z.literal("record"),id}).strict(),
  z.object({...common,action:z.literal("status"),id,status:z.enum(journalStatuses)}).strict(),
  z.object({...common,action:z.literal("remove"),id}).strict(),
  z.object({...common,action:z.literal("import"),saved:z.array(saved).max(libraryLimit),journey:z.array(journey).max(libraryLimit)}).strict(),
]);
