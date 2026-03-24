"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuth, clearAuth } from "@/lib/auth";
import React from "react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

/* ================= TYPES ================= */

interface Patient {
  patient_id: string;
  name: string;
  risk_level?: "low" | "medium" | "high";
}

interface Report {
  id: number;
  patient_id: string;
  parsed_text: string | null;
  created_at: string;
  report_type?: string | null;
}

/* ================= PAGE ================= */

export default function DoctorPage() {
  const router = useRouter();
  const patientRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [token, setToken] = useState("");
  const [stats, setStats] = useState<any>(null);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    null
  );

  const [summary, setSummary] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [loadingPatient, setLoadingPatient] = useState(false);
  const [allReports, setAllReports] = useState<Report[]>([]);

  /* ================= AUTH + LOAD ================= */

  useEffect(() => {
    const auth = getAuth();
    if (!auth || auth.role !== "doctor") {
      router.replace("/login");
      return;
    }

    setToken(auth.token);

    fetch(`${API_BASE}/analytics/doctor`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    })
      .then((r) => r.json())
      .then(setStats)
      .catch(console.error);

    fetch(`${API_BASE}/patients`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    })
      .then((r) => r.json())
      .then(setPatients)
      .catch(console.error);
  }, [router]);

  /* ================= LOAD PATIENT ================= */

  useEffect(() => {
    if (!selectedPatientId || !token) return;

    setLoadingPatient(true);

    Promise.all([
      fetch(`${API_BASE}/summary/${selectedPatientId}/patient`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch(`${API_BASE}/reports/by-patient/${selectedPatientId}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ])
      .then(async ([s, r]) => {
        setSummary(s.ok ? (await s.json()).summary : null);
        setReports(r.ok ? await r.json() : []);
      })
      .finally(() => setLoadingPatient(false));
  }, [selectedPatientId, token]);

  /* ================= SEARCH ================= */

  useEffect(() => {
    if (!searchQuery) return;

    const match = patients.find(
      (p) => p.patient_id.toLowerCase() === searchQuery.toLowerCase()
    );

    if (match) {
      setSelectedPatientId(match.patient_id);
      patientRefs.current[match.patient_id]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [searchQuery, patients]);

  function handleLogout() {
    clearAuth();
    router.replace("/login");
  }

  function riskLabel(level?: string) {
    if (level === "high") return "High Risk";
    if (level === "medium") return "Monitor";
    return "Stable";
  }

  /* ================= RENDER ================= */

  return (
    <div className="min-h-screen bg-[#f4f7f9] text-slate-900 relative overflow-hidden">
      {/* BACKGROUND */}
      <div className="absolute inset-0 z-0 opacity-40 pointer-events-none">
        <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-teal-200/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] bg-blue-200/40 rounded-full blur-[100px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px]" />
      </div>

      {/* HEADER */}
      <header className="relative z-20 bg-white/80 backdrop-blur border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-8 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-black tracking-tight">
              CORE<span className="text-teal-600">MED</span>
            </h1>
            <p className="text-xs text-slate-500">Doctor Dashboard</p>
          </div>
          <button
            onClick={handleLogout}
            className="text-sm font-semibold text-slate-500 hover:text-red-600"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-8 py-8 space-y-8">
        {/* KPI */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-end">
          {/* KPI 1 */}
          <Kpi title="Total Patients" value={stats?.total_patients} />

          {/* KPI 2 */}
          <Kpi title="Reports Today" value={stats?.reports_today} />

          {/* SEARCH */}
          <div className="bg-white border border-slate-200/60 rounded-2xl shadow-sm p-4">
            <p className="text-xs uppercase tracking-widest text-slate-400 font-bold mb-2">
              Search Patient
            </p>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Enter Patient ID (e.g. 3)"
              className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3
                        focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>
        </section>

        {/* LOOKUP */}

        {/* MAIN */}
        <section className="space-y-6">
          {/* SIDEBAR */}
          {/* PATIENT TABLE */}
          <section className="bg-white border border-slate-200/60 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">
                Patients
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-3 text-left">Patient</th>
                    <th className="px-6 py-3 text-left">Patient ID</th>
                    <th className="px-6 py-3 text-left">Risk</th>
                    <th className="px-6 py-3 text-left">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {patients.map((p) => (
                    <React.Fragment key={p.patient_id}>
                      {/* PATIENT ROW */}
                      <tr
                        ref={(el) => (patientRefs.current[p.patient_id] = el)}
                        onClick={() => setSelectedPatientId(p.patient_id)}
                        className={`cursor-pointer transition
                          ${
                            selectedPatientId === p.patient_id
                              ? "bg-teal-50"
                              : "hover:bg-slate-50"
                          }`}
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {/* Avatar */}
                            <div className="h-8 w-8 rounded-full bg-teal-100 flex items-center justify-center
                                            text-teal-700 font-bold text-sm">
                              {p.name.charAt(0).toUpperCase()}
                            </div>

                            {/* Name */}
                            <span className="font-semibold text-slate-900">
                              {p.name}
                            </span>
                          </div>
                        </td>


                        <td className="px-6 py-4 text-slate-500">
                          {p.patient_id}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-2 text-xs font-bold
                              ${
                                p.risk_level === "high"
                                  ? "text-red-700"
                                  : p.risk_level === "medium"
                                  ? "text-yellow-700"
                                  : "text-green-700"
                              }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full
                                ${
                                  p.risk_level === "high"
                                    ? "bg-red-500"
                                    : p.risk_level === "medium"
                                    ? "bg-yellow-400"
                                    : "bg-green-500"
                                }`}
                            />
                            {p.risk_level ?? "low"}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-green-100 text-green-700">
                            Active
                          </span>
                        </td>
                      </tr>

                      {/* INLINE SUMMARY ROW */}
                      {selectedPatientId === p.patient_id && (
                        <tr className="bg-slate-50">
                          <td colSpan={4} className="px-6 py-5">
                            {/* HEADER ROW */}
                            <div className="flex justify-between items-center mb-4">
                              <h4 className="text-xs font-bold uppercase tracking-widest text-teal-600">
                                Clinical Summary
                              </h4>

                              <button
                                onClick={() =>
                                  router.push(`/doctor/analytics?patient=${selectedPatientId}`)
                                }
                                className="text-xs font-bold px-4 py-2 rounded-xl
                                          bg-slate-900 text-white hover:bg-teal-600
                                          transition-all shadow-sm"
                              >
                                View Analytics →
                              </button>
                            </div>

                            {/* SUMMARY */}
                            <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
                              <div className="text-sm whitespace-pre-wrap text-slate-700">
                                {loadingPatient
                                  ? "Loading summary..."
                                  : summary ?? "No summary available."}
                              </div>
                            </div>

                            {/* MEDICAL RECORDS */}
                            <div className="bg-white border border-slate-200 rounded-xl p-5">
                              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-600 mb-3">
                                Medical Records
                              </h4>

                              {reports.length === 0 ? (
                                <p className="text-slate-400 text-sm">
                                  No records available.
                                </p>
                              ) : (
                                reports.map((r) => (
                                  <div
                                    key={r.id}
                                    className="bg-slate-50 rounded-lg p-3 mb-2"
                                  >
                                    <p className="text-xs font-semibold">
                                      {r.report_type === "image"
                                        ? "Imaging Report"
                                        : "Medical Report"}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Uploaded on{" "}
                                      {new Date(r.created_at).toLocaleDateString()}
                                    </p>
                                  </div>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>

              </table>
            </div>
          </section>


          {/* DETAIL */}
          
        </section>
      </main>
    </div>
  );
}

/* ================= COMPONENTS ================= */

function Kpi({
  title,
  value,
  danger,
}: {
  title: string;
  value: number | string;
  danger?: boolean;
}) {
  return (
    <div
      className={`bg-white border border-slate-200/60 rounded-2xl shadow-sm p-6 transition-all duration-300
        hover:-translate-y-1 hover:shadow-lg ${
          danger ? "hover:shadow-red-200/40" : "hover:shadow-teal-200/40"
        }`}
    >
      <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">
        {title}
      </p>
      <p
        className={`text-3xl font-bold mt-2 ${
          danger ? "text-red-600" : "text-slate-900"
        }`}
      >
        {value ?? "—"}
      </p>
    </div>
  );
}