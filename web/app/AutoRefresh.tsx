"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// shortcut: polls every 2s so new calls appear on camera; fine for a demo, use push for real use
export default function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
