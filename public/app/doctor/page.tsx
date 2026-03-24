"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuth, clearAuth } from "@/lib/auth";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

interface Report {
  id: number;
  patient_id: string;
  uploader_role: string;
  file_path: string;
  parsed_text: string | null;
  created_at: string;
  report_type?: string | null;
  source_label?: string | null;
}

interface SummaryResponse {
  patient_id: string;
  summary_type: string;
  summary: string;
}

export default function DoctorPage() {
  const router = useRouter();

  // Auth
  const [token, setToken] = useState("");

  // Patient selection
  const [currentPatientId, setCurrentPatientId] = useState("");
  const [searchInput, setSearchInput] = useState("");

  // Data state
  const [loadingData, setLoadingData] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);

  // ---------- AUTH CHECK ----------
  useEffect(() => {
    const auth = getAuth();
    if (!auth || auth.role !== "doctor") {
      router.replace("/login");
      return;
    }
    setToken(auth.token);
  }, [router]);

  // ---------- LOAD DATA ----------
  useEffect(() => {
    if (token && currentPatientId) {
      loadPatientData(token, currentPatientId);
    }
  }, [token, currentPatientId]);

  const handleSearchPatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setCurrentPatientId(searchInput.trim());
      setSummary(null);
      setReports([]);
      setError(null);
    }
  };

  const handleClearPatient = () => {
    setCurrentPatientId("");
    setSearchInput("");
    setSummary(null);
    setReports([]);
    setError(null);
  };

  async function loadPatientData(tokenArg: string, pidArg: string) {
    if (!tokenArg || !pidArg) return;

    setLoadingData(true);
    setError(null);

    try {
      const summaryRes = await fetch(
        `${API_BASE}/summary/${encodeURIComponent(pidArg)}/patient`,
        { headers: { Authorization: `Bearer ${tokenArg}` } }
      );

      if (summaryRes.ok) {
        const summaryData: SummaryResponse = await summaryRes.json();
        setSummary(summaryData.summary);
      }

      const reportsRes = await fetch(
        `${API_BASE}/reports/by-patient/${encodeURIComponent(pidArg)}`,
        { headers: { Authorization: `Bearer ${tokenArg}` } }
      );

      if (!reportsRes.ok) {
        throw new Error("Failed to fetch reports");
      }

      const reportsData: Report[] = await reportsRes.json();
      setReports(reportsData);
    } catch (err: any) {
      console.error(err);
      setError(err.message ?? "Failed to load data");
    } finally {
      setLoadingData(false);
    }
  }

  async function handleDeleteReport(reportId: number) {
    if (!token || !currentPatientId) return;

    const confirmDelete = window.confirm(
      "Are you sure you want to delete this report? This action cannot be undone."
    );

    if (!confirmDelete) return;

    try {
      const res = await fetch(`${API_BASE}/reports/${reportId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error("Failed to delete report");
      }

      await loadPatientData(token, currentPatientId);
    } catch (err) {
      console.error(err);
      alert("Error deleting report");
    }
  }

  function handleLogout() {
    clearAuth();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-white border-b">
        <div className="max-w-6xl mx-auto px-4 py-3 flex justify-between items-center">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Doctor Dashboard
            </h1>
            {currentPatientId ? (
              <p className="text-xs text-slate-500">
                Viewing Patient:{" "}
                <span className="font-semibold text-blue-600">
                  {currentPatientId}
                </span>
              </p>
            ) : (
              <p className="text-xs text-slate-500">
                Clinical overview & patient access
              </p>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="text-sm text-slate-500 hover:text-red-600"
          >
            Logout
          </button>
        </div>
      </header>

      {/* MAIN */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 space-y-6">
        {/* -------- NO PATIENT SELECTED -------- */}
        {!currentPatientId && (
          <div className="flex flex-col items-center justify-center h-[60vh]">
            <div className="w-full max-w-md bg-white rounded-xl border p-6 text-center space-y-4">
              <h2 className="text-xl font-bold">Patient Lookup</h2>
              <p className="text-sm text-slate-500">
                Enter Patient ID to view records
              </p>

              <form onSubmit={handleSearchPatient} className="space-y-3">
                <input
                  type="text"
                  placeholder="e.g. P001"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full border rounded-lg px-4 py-3 text-center"
                />

                <button
                  type="submit"
                  disabled={!searchInput.trim()}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg disabled:opacity-50"
                >
                  Fetch Records
                </button>
              </form>
            </div>
          </div>
        )}

        {/* -------- PATIENT SELECTED -------- */}
        {currentPatientId && (
          <>
            <button
              onClick={handleClearPatient}
              className="text-sm text-blue-600 hover:underline"
            >
              ← Switch Patient
            </button>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 border px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <div className="grid gap-6 md:grid-cols-[1.6fr,1fr]">
              {/* SUMMARY */}
              <section className="bg-white rounded-xl border p-5 space-y-3">
                <div className="flex justify-between items-center">
                  <h2 className="text-sm font-bold text-blue-700 uppercase">
                    Clinical Summary
                  </h2>

                  <button
                    onClick={() =>
                      loadPatientData(token, currentPatientId)
                    }
                    disabled={loadingData}
                    className="text-xs px-3 py-1.5 rounded bg-slate-100 hover:bg-blue-50 disabled:opacity-50"
                  >
                    {loadingData ? "Refreshing..." : "Refresh"}
                  </button>
                </div>

                <div className="bg-slate-50 rounded-lg p-4 min-h-[90px]">
                  {!summary && !loadingData && (
                    <p className="text-sm text-slate-400 italic">
                      No summary available.
                    </p>
                  )}

                  {summary && (
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">
                      {summary}
                    </p>
                  )}
                </div>
              </section>

              {/* REPORTS */}
              <aside className="bg-white rounded-xl border p-5 h-[600px] flex flex-col">
                <h3 className="text-sm font-bold mb-3 uppercase">
                  Medical Records
                </h3>

                <div className="flex-1 overflow-y-auto space-y-3">
                  {reports.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center mt-10">
                      No records available.
                    </p>
                  ) : (
                    reports.map((r) => (
                      <div
                        key={r.id}
                        className="border rounded-lg p-4 bg-slate-50"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-xs font-bold">
                              Record #{r.id}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {new Date(
                                r.created_at
                              ).toLocaleDateString()}
                            </p>
                          </div>

                          <button
                            onClick={() =>
                              handleDeleteReport(r.id)
                            }
                            className="text-[10px] text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        </div>

                        {r.parsed_text && (
                          <details className="mt-2">
                            <summary className="cursor-pointer text-[10px] text-slate-500">
                              Extracted Insights
                            </summary>
                            <div className="mt-2 text-[11px] text-slate-600 bg-white p-3 rounded border">
                              {r.parsed_text.slice(0, 300)}...
                            </div>
                          </details>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </aside>
            </div>

            {/* ANALYTICS */}
            <div>
              <button
                onClick={() => router.push("/doctor/analytics")}
                className="mt-4 border px-6 py-3 rounded-xl hover:bg-slate-100"
              >
                View Patient Analytics
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}