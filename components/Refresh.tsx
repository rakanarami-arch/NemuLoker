"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export default function Refresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      const editing=document.activeElement?.closest("input,textarea,select,[contenteditable=true]");
      if (!document.hidden&&!editing) router.refresh();
    };
    const timer=window.setInterval(refresh,15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [router]);
  return null;
}
