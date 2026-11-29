export const journalStatuses=["Disiapkan","Dikirim","Ditinjau","Wawancara","Tidak dilanjutkan"] as const;
export const libraryLimit=200;
export type JournalStatus=typeof journalStatuses[number];
export type LibraryEntry={id:string;date:string;status?:JournalStatus};
export type LibraryState={active:boolean;account?:boolean;scope:string|null;revision:number;expiresAt:string|null;saved:LibraryEntry[];journey:LibraryEntry[]};
export const emptyLibrary:LibraryState={active:false,scope:null,revision:0,expiresAt:null,saved:[],journey:[]};
