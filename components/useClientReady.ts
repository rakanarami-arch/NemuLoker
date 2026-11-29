"use client";
import {useSyncExternalStore} from "react";
const subscribe=()=>()=>{};
const ready=()=>true;
const pending=()=>false;
export function useClientReady(){return useSyncExternalStore(subscribe,ready,pending)}
