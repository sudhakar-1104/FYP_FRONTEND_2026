"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuth, clearAuth } from "@/lib/auth";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

export default function LabPage() {
  const router = useRouter();

  const [token, setToken] = useState("");
  const [patientId, setPatientId] = useState("");

  // Report upload
  const [reportType, setReportType] = useState<"text" | "lab">("text");
  const [file, setFile] = useState<File | null>(null);
  const [labJson, setLabJson] = useState("");

  // CSV upload
  const [csvFile, setCsvFile] = useState<File | null>(null);

  // UI state
  const [loading, setLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 🔐 Role guard
  useEffect(() => {
    const auth = getAuth();
    const isLab =
      auth?.role === "lab_tech" || auth?.role === "lab technician";

    if (!auth || !isLab) {
      router.replace("/login");
      return;
    }
    setToken(auth.token);
  }, [router]);

  // Remove selected file
  function handleRemoveFile(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setFile(null);
  }

  // -------------------------------
  // Upload single report
  // -------------------------------
  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);

    if (!patientId.trim()) {
      setError("Please enter a Patient ID.");
      return;
    }

    if (reportType === "lab" && !labJson.trim()) {
      setError("Please enter lab data in JSON format.");
      return;
    }

    if (reportType === "text" && !file) {
      setError("Please select a report file.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("patient_id", patientId.trim());
      formData.append("report_type", reportType);

      if (reportType === "lab") {
        formData.append("extracted_data", labJson);
      } else {
        formData.append("file", file as File);
      }

      const res = await fetch(`${API_BASE}/reports/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
      }

      setStatus("Report uploaded successfully.");
      setFile(null);
      setLabJson("");
    } catch (err: any) {
      setError(err.message || "Upload failed.");
    } finally {
      setLoading(false);
    }
  }

  // -------------------------------
  // CSV bulk upload
  // -------------------------------
  async function handleCsvUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);

    if (!csvFile) {
      setError("Please select a CSV file.");
      return;
    }

    setCsvLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", csvFile);

      const res = await fetch(`${API_BASE}/reports/upload-csv`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      const data = await res.json();
      setStatus(`CSV upload completed. ${data.reports_created} reports created.`);
      setCsvFile(null);
    } catch (err: any) {
      setError(err.message || "CSV upload failed.");
    } finally {
      setCsvLoading(false);
    }
  }

  function handleLogout() {
    clearAuth();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* HEADER */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <h1 className="text-lg font-bold">Lab Technician Dashboard</h1>
          <button
            onClick={handleLogout}
            className="text-sm text-slate-500 hover:text-red-600"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {/* SINGLE REPORT */}
        <section className="bg-white rounded-xl border p-6">
          <h2 className="font-semibold mb-4">Upload Individual Report</h2>

          <form onSubmit={handleUpload} className="space-y-4">
            <input
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              placeholder="Patient ID"
              className="w-full border p-3 rounded"
            />

            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as any)}
              className="w-full border p-3 rounded"
            >
              <option value="text">Text / Document</option>
              <option value="lab">Lab Report (Structured JSON)</option>
            </select>

            {reportType === "lab" ? (
              <textarea
                value={labJson}
                onChange={(e) => setLabJson(e.target.value)}
                placeholder='{"hba1c":6.9,"glucose":135}'
                className="w-full border p-3 rounded h-32"
              />
            ) : (
              <div className="border-dashed border-2 rounded-xl p-6 text-center">
                <input
                  type="file"
                  className="hidden"
                  id="file-upload"
                  onChange={(e) =>
                    setFile(e.target.files?.[0] ?? null)
                  }
                />
                <label htmlFor="file-upload" className="cursor-pointer">
                  {file ? (
                    <div>
                      <p className="font-medium">{file.name}</p>
                      <button
                        onClick={handleRemoveFile}
                        className="mt-2 text-xs text-red-600 underline"
                      >
                        Remove file
                      </button>
                    </div>
                  ) : (
                    <p className="text-slate-500">
                      Click to upload report file
                    </p>
                  )}
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 text-white py-3 rounded"
            >
              {loading ? "Uploading..." : "Upload Report"}
            </button>
          </form>
        </section>

        {/* CSV BULK */}
        <section className="bg-white rounded-xl border p-6">
          <h2 className="font-semibold mb-4">Bulk Upload (CSV)</h2>

          <form onSubmit={handleCsvUpload} className="space-y-4">
            <input
              type="file"
              accept=".csv"
              onChange={(e) =>
                setCsvFile(e.target.files?.[0] ?? null)
              }
            />
            <button
              type="submit"
              disabled={csvLoading}
              className="w-full bg-emerald-600 text-white py-3 rounded"
            >
              {csvLoading ? "Uploading..." : "Upload CSV"}
            </button>
          </form>
        </section>

        {error && <div className="text-red-600">{error}</div>}
        {status && <div className="text-green-600">{status}</div>}
      </main>
    </div>
  );
}
