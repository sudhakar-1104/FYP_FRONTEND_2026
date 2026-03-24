"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuth, clearAuth } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

export default function LabPage() {
  const router = useRouter();

  const [token, setToken] = useState("");
  const [patientId, setPatientId] = useState("");
  const [reportType, setReportType] = useState<"text" | "lab" | "image">("text");
  const [file, setFile] = useState<File | null>(null);
  const [labJson, setLabJson] = useState("");
  const [csvFile, setCsvFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"single" | "bulk">("single");

  useEffect(() => {
    const auth = getAuth();
    const isLab = auth?.role === "lab_tech" || auth?.role === "lab technician";
    if (!auth || !isLab) {
      router.replace("/login");
      return;
    }
    setToken(auth.token);
  }, [router]);

  function handleLogout() {
    clearAuth();
    router.replace("/login");
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    if (!patientId.trim()) return setError("Patient ID required.");
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("patient_id", patientId.trim());
      if (reportType === "lab") {
        formData.append("report_type", "lab");
        formData.append("extracted_data", labJson);
      } else if (reportType === "image" && file) {
        formData.append("file", file);
      } else if (file) {
        formData.append("report_type", "text");
        formData.append("file", file);
      }

      const endpoint =
        reportType === "image"
          ? `${API_BASE}/analytics/image/upload`
          : `${API_BASE}/reports/upload`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) throw new Error(await res.text());
      setStatus("Report uploaded successfully.");
      setFile(null);
      setLabJson("");
      setPatientId("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCsvUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    if (!csvFile) return setError("Select a CSV source.");
    setCsvLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", csvFile);
      const res = await fetch(`${API_BASE}/reports/upload-csv`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setStatus(`Success: ${data.reports_created} reports created.`);
      setCsvFile(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCsvLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#f4f7f9] font-sans text-slate-900 overflow-hidden relative">
      {/* LOGIN PAGE BACKGROUND */}
      <div className="absolute inset-0 z-0 opacity-40">
        <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-teal-200/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] bg-blue-200/40 rounded-full blur-[100px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px]" />
      </div>

      {/* NAVIGATION */}
      <nav className="relative z-20 bg-white/70 backdrop-blur-md border-b border-slate-200/60">
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
          <span className="text-xl font-bold tracking-tight">
            Lab<span className="text-teal-600">Portal</span>
          </span>
          <button
            onClick={handleLogout}
            className="text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-teal-600 transition flex items-center gap-2 group"
          >
            Logout
            <svg
              className="w-4 h-4 group-hover:translate-x-1 transition-transform"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </button>
        </div>
      </nav>

      <main className="relative z-10 max-w-4xl mx-auto px-6 py-16">
        <div className="mb-12">
          <h1 className="text-4xl font-bold tracking-tight">
            Report <span className="text-teal-600">Ingestion</span>
          </h1>
          <p className="text-slate-500 mt-2 text-lg">
            Secure clinical data synchronization pipeline.
          </p>
        </div>

        {/* UNIFIED MAIN CARD */}
        <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)] overflow-hidden">
          {/* TABS */}
          <div className="flex border-b border-slate-100 bg-slate-50/40">
            <button
              onClick={() => setActiveTab("single")}
              className={`flex-1 py-6 text-xs font-bold uppercase tracking-[0.2em] transition-all ${
                activeTab === "single"
                  ? "bg-white text-slate-900 border-b-2 border-teal-600"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              Individual Entry
            </button>
            <button
              onClick={() => setActiveTab("bulk")}
              className={`flex-1 py-6 text-xs font-bold uppercase tracking-[0.2em] transition-all ${
                activeTab === "bulk"
                  ? "bg-white text-slate-900 border-b-2 border-teal-600"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              Bulk Migration
            </button>
          </div>

          <div className="p-10 lg:p-14">
            {activeTab === "single" ? (
              <form onSubmit={handleUpload} className="space-y-8">
                <div className="grid md:grid-cols-2 gap-8">
                  <div className="space-y-2.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                      Patient Identifier
                    </label>
                    <input
                      value={patientId}
                      onChange={(e) => setPatientId(e.target.value)}
                      placeholder="e.g. PAT-9921"
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all placeholder:text-slate-300"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                      Data Category
                    </label>
                    <select
                      value={reportType}
                      onChange={(e) => setReportType(e.target.value as any)}
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all appearance-none cursor-pointer"
                    >
                      <option value="text">Clinical Document (PDF/TXT/AUDIO)</option>
                      <option value="lab">Structured Metrics (JSON)</option>
                      <option value="image">Medical Image (X-ray / MRI / CT)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                    Payload Content
                  </label>

                  {reportType === "lab" ? (
                    <textarea
                      value={labJson}
                      onChange={(e) => setLabJson(e.target.value)}
                      placeholder='{ "metrics": { "glucose": 110 } }'
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 h-44 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                    />
                  ) : (
                    <div
                      className={`relative border-2 border-dashed rounded-[2rem] p-12 transition-all flex flex-col items-center justify-center ${
                        file
                          ? "border-teal-500 bg-slate-50"
                          : "border-slate-200 hover:border-teal-500"
                      }`}
                    >
                      <input
                        type="file"
                        accept={
                          reportType === "image"
                            ? "image/*"
                            : reportType === "text"
                            ? ".pdf,.txt,.wav,.mp3,.m4a,.ogg"
                            : undefined
                        }
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      />
                      {file ? (
                        <div className="text-center">
                          <p className="font-bold text-lg">{file.name}</p>
                          <button
                            type="button"
                            onClick={() => setFile(null)}
                            className="text-xs font-bold text-red-500 mt-2 uppercase tracking-widest"
                          >
                            Discard File
                          </button>
                        </div>
                      ) : (
                        <p className="text-slate-400 italic">
                          Drag & drop or{" "}
                          <span className="text-teal-600 font-bold underline">
                            browse clinical records
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 hover:bg-teal-600 text-white font-bold py-5 rounded-2xl transition-all shadow-xl shadow-slate-200 hover:shadow-teal-500/30 active:scale-[0.98]"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto" />
                  ) : (
                    "Commit Report Access"
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCsvUpload} className="space-y-8">
                <div
                  className={`relative border-2 border-dashed rounded-[2rem] p-16 transition-all flex flex-col items-center justify-center ${
                    csvFile
                      ? "border-teal-500 bg-slate-50"
                      : "border-slate-200 hover:border-teal-500"
                  }`}
                >
                  <input
                    type="file"
                    accept=".csv"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    onChange={(e) =>
                      setCsvFile(e.target.files?.[0] ?? null)
                    }
                  />
                  {csvFile ? (
                    <p className="font-bold text-lg">{csvFile.name}</p>
                  ) : (
                    <p className="text-slate-400 italic">
                      Upload{" "}
                      <span className="text-teal-600 font-bold underline">
                        CSV source
                      </span>{" "}
                      for batch migration
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={csvLoading}
                  className="w-full bg-slate-900 hover:bg-teal-600 text-white font-bold py-5 rounded-2xl transition-all shadow-xl shadow-slate-200 hover:shadow-teal-500/30 active:scale-[0.98]"
                >
                  {csvLoading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto" />
                  ) : (
                    "Initiate Batch Migration"
                  )}
                </button>
              </form>
            )}
          </div>

          {(status || error) && (
            <div
              className={`mx-10 mb-10 p-6 rounded-2xl border flex items-center gap-4 ${
                error
                  ? "bg-red-50 border-red-100 text-red-700"
                  : "bg-slate-50 border-slate-100 text-slate-900"
              }`}
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  error ? "bg-red-100" : "bg-teal-100"
                }`}
              >
                <div
                  className={`w-2 h-2 rounded-full animate-pulse ${
                    error ? "bg-red-500" : "bg-teal-600"
                  }`}
                />
              </div>
              <div>
                <h5 className="text-[10px] font-bold uppercase tracking-widest opacity-60">
                  {error ? "Submission Failed" : "Ingestion Success"}
                </h5>
                <p className="text-sm font-bold">{status || error}</p>
              </div>
            </div>
          )}
        </div>

        <div className="mt-8 text-center text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em]">
          Secured Clinical Interface Node: RAG-01-LAB
        </div>
      </main>
    </div>
  );
}
