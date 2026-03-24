"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveAuth } from "@/lib/auth";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

interface LoginResponse {
  access_token: string;
  token_type: string;
  password_reset_required?: boolean;
}

interface MeResponse {
  id: number;
  username: string;
  role: "admin" | "doctor" | "patient" | "lab_tech" | "lab technician"; 
  patient_id?: string | null;
}

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          username,
          password,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);

        throw new Error(errData?.detail || "Invalid username or password");
      }

      const data: LoginResponse = await res.json();
      const token = data.access_token;

      if (data.password_reset_required) {
        saveAuth({
          token, 
          role: "patient",
          patientId: null,
          needsPasswordReset: true,
          username,
        });

        router.push("/reset-password");
        return;
      }

      const meRes = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!meRes.ok) {
        throw new Error("Failed to fetch user info");
      }

      const me: MeResponse = await meRes.json();

      saveAuth({
        token,
        role: me.role,
        patientId: me.patient_id ?? null,
      });

      if (me.role === "patient") {
        router.push("/patient");
      } else if (me.role === "doctor") {
        router.push("/doctor");
      } else if (me.role === "lab_tech" || me.role === "lab technician") {
        router.push("/lab");
      } else if (me.role === "admin") {
        router.push("/admin");
      } else {
        throw new Error(`Unknown role: ${me.role}`);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message ?? "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
  <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-slate-50">
    
    {/* LEFT – BRANDING / INFO */}
    <div className="hidden lg:flex flex-col justify-center px-20 bg-gradient-to-br from-slate-900 to-slate-800 text-white">
      <h1 className="text-4xl font-bold leading-tight mb-6">
        Multimodal <br /> Healthcare Assistant
      </h1>

      <p className="text-slate-300 text-lg leading-relaxed max-w-md">
        AI-powered clinical summarization, patient analytics, and secure
        role-based medical access using Retrieval-Augmented Generation.
      </p>

      <div className="mt-10 space-y-4 text-slate-300 text-sm">
        <div className="flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-blue-500"></span>
          Secure JWT Authentication
        </div>
        <div className="flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-green-500"></span>
          Patient & Doctor Analytics
        </div>
        <div className="flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-indigo-500"></span>
          RAG-based Medical Chat
        </div>
      </div>

      <p className="mt-16 text-xs text-slate-400">
        © 2024 Amrita Vishwa Vidyapeetham · CSE
      </p>
    </div>

    {/* RIGHT – LOGIN FORM */}
    <div className="flex items-center justify-center px-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-6">

        {/* HEADER */}
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              className="h-7 w-7"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v12m6-6H6"
              />
            </svg>
          </div>

          <h2 className="text-2xl font-bold text-slate-900">
            Sign in to your account
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Authorized medical access only
          </p>
        </div>

        {/* FORM */}
        <form onSubmit={handleLogin} className="space-y-5">

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="doctor_smith"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm
                         focus:outline-none focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm
                         focus:outline-none focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500"
              required
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-lg
                       bg-blue-600 hover:bg-blue-700 text-white py-3 text-sm font-semibold
                       transition disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Signing in...
              </>
            ) : (
              "Login"
            )}
          </button>
        </form>

        <p className="text-center text-xs text-slate-400">
          Protected by role-based access control
        </p>
      </div>
    </div>
  </div>
);
}