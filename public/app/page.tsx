"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuth } from "@/lib/auth";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const auth = getAuth();
    if (!auth) {
      router.replace("/login");
    } else if (auth.role === "patient") {
      router.replace("/patient");
    } else if (auth.role === "doctor") {
      router.replace("/doctor");
    } else if (auth.role === "lab_tech" || auth.role === "lab technician") {
      router.replace("/lab");
    } else {
      router.replace("/login");
    }
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center space-y-4">
      {/* Decorative Pulse Effect */}
      <div className="relative flex h-12 w-12">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-12 w-12 bg-blue-500"></span>
      </div>
      
      <p className="text-sm font-medium text-slate-500 animate-pulse">
        Securely redirecting to your portal...
      </p>
    </div>
  );
}