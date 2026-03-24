"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { getAuth, clearAuth } from "@/lib/auth";

/* ---------------- TYPES ---------------- */
interface IWindow extends Window {
  webkitSpeechRecognition: any;
  SpeechRecognition: any;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

interface Report {
  id: number;
  patient_id: string;
  uploader_role: string;
  file_path: string;
  parsed_text: string | null;
  created_at: string;
}

interface SummaryResponse {
  patient_id: string;
  summary_type: string;
  summary: string;
}

/* ---------------- COMPONENT ---------------- */
export default function PatientPage() {
  const router = useRouter();

  const [token, setToken] = useState("");
  const [patientId, setPatientId] = useState("");
  const [loadingData, setLoadingData] = useState(false);

  const [totalReports, setTotalReports] = useState(0);
  const [lastUpdated, setLastUpdated] = useState("—");

  const [summary, setSummary] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);

  /* ---------------- INIT ---------------- */
  useEffect(() => {
    const auth = getAuth();
    if (!auth || auth.role !== "patient" || !auth.patientId) {
      router.replace("/login");
      return;
    }
    setToken(auth.token);
    setPatientId(auth.patientId);
    loadPatientData(auth.token, auth.patientId);
  }, [router]);

  async function loadPatientData(t: string, pid: string) {
    setLoadingData(true);
    setError(null);

    try {
      const summaryRes = await fetch(
        `${API_BASE}/summary/${encodeURIComponent(pid)}/patient`,
        { headers: { Authorization: `Bearer ${t}` } }
      );
      const summaryData: SummaryResponse = await summaryRes.json();
      setSummary(summaryData.summary ?? null);

      const reportsRes = await fetch(
        `${API_BASE}/reports/by-patient/${encodeURIComponent(pid)}`,
        { headers: { Authorization: `Bearer ${t}` } }
      );
      const reportsData: Report[] = await reportsRes.json();
      setReports(reportsData);

      setTotalReports(reportsData.length);
      if (reportsData.length > 0) {
        const latest = reportsData.reduce((a, b) =>
          new Date(a.created_at) > new Date(b.created_at) ? a : b
        );
        setLastUpdated(
          new Date(latest.created_at).toLocaleDateString()
        );
      }
    } catch (err: any) {
      setError("Failed to load patient data.");
    } finally {
      setLoadingData(false);
    }
  }

  function handleLogout() {
    clearAuth();
    router.replace("/login");
  }

  const healthStatus =
    totalReports === 0
      ? { label: "No Data", color: "bg-slate-200 text-slate-600" }
      : { label: "Stable", color: "bg-green-100 text-green-700" };

  /* ---------------- UI ---------------- */
  return (
    <div className="min-h-screen bg-slate-50">
      {/* HEADER */}
      <header className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Patient Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Your personal health overview
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="text-sm text-slate-500 hover:text-red-600"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-10">
        {/* STATS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard
            icon="📄"
            label="Total Reports"
            value={loadingData ? "—" : totalReports}
            sub="Uploaded documents"
          />
          <StatCard
            icon="🫀"
            label="Health Status"
            value={healthStatus.label}
            badgeColor={healthStatus.color}
            sub="Based on available data"
          />
          <StatCard
            icon="🕒"
            label="Last Updated"
            value={loadingData ? "—" : lastUpdated}
            sub="Most recent upload"
          />
        </section>

        {/* SUMMARY */}
        <section className="bg-white rounded-xl border p-6">
          <h2 className="text-lg font-semibold mb-1">
            Health Summary
          </h2>
          <p className="text-xs text-slate-400 mb-3">
            AI-generated overview from your reports
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            {summary ??
              "Upload medical reports to generate a personalized health summary."}
          </p>
        </section>

        {/* REPORTS */}
        <section className="bg-white rounded-xl border p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Recent Reports</h2>
            <button
              onClick={() => router.push("/patient/analytics")}
              className="text-sm text-indigo-600 hover:underline"
            >
              View Analytics →
            </button>
          </div>

          {reports.length ? (
            <ul className="divide-y">
              {reports.map((r) => (
                <li key={r.id} className="py-3 flex justify-between">
                  <div>
                    <p className="text-sm font-medium">
                      📑 Medical Report
                    </p>
                    <p className="text-xs text-slate-500">
                      Uploaded on{" "}
                      {new Date(r.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {r.uploader_role}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              No reports uploaded yet.
            </p>
          )}
        </section>

        {/* ACTIONS */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={() => reports.length && router.push("/chat")}
            disabled={reports.length === 0}
            className={`rounded-xl py-4 text-sm font-semibold transition
              ${
                reports.length === 0
                  ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                  : "bg-indigo-600 hover:bg-indigo-700 text-white"
              }`}
          >
            💬 Chat with Health Assistant
          </button>

          <button
            onClick={() => router.push("/patient/analytics")}
            className="rounded-xl border border-slate-300 py-4
                       text-sm font-semibold hover:bg-slate-100"
          >
            📊 View Health Analytics
          </button>
        </section>
      </main>
    </div>
  );
}

/* ---------------- SMALL COMPONENTS ---------------- */
function StatCard({
  icon,
  label,
  value,
  sub,
  badgeColor,
}: {
  icon: string;
  label: string;
  value: any;
  sub: string;
  badgeColor?: string;
}) {
  return (
    <div className="bg-white rounded-xl border p-6 hover:shadow-sm transition">
      <div className="flex items-center gap-3">
        <span className="text-2xl">{icon}</span>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
      <p
        className={`mt-2 text-2xl font-bold ${
          badgeColor ?? "text-slate-900"
        }`}
      >
        {value}
      </p>
      <p className="text-xs text-slate-400">{sub}</p>
    </div>
  );
}
