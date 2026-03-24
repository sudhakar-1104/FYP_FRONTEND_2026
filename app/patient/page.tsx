"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { getAuth, clearAuth } from "@/lib/auth";

// Import Recharts for professional medical graphing
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  AreaChart,
  Area
} from "recharts";

const METRIC_COLORS = [
  "#0d9488", // teal
  "#6366f1", // indigo
  "#22c55e", // green
  "#f59e0b", // amber
  "#ef4444", // red
  "#3b82f6", // blue
  "#8b5cf6", // violet
  "#14b8a6", // cyan
];

/* ================= TYPES ================= */
interface IWindow extends Window {
  webkitSpeechRecognition: any;
  SpeechRecognition: any;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";
const EXCLUDED_ANALYTICS_KEYS = ["age", "embedding_id"];

interface Report {
  id: number;
  patient_id: string;
  uploader_role: string;
  file_path: string;
  parsed_text: string | null;
  created_at: string;
  report_type?: string | null;
  source_label?: string | null;
  extracted_data?: any; // Added to capture potential lab values
}

interface SummaryResponse {
  patient_id: string;
  summary_type: string;
  summary: string;
  health_status?: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  created_at?: string;
  file_name?: string;
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;

  const units: Record<string, string> = {
    hba1c: "%",
    glucose: "mg/dL",
    cholesterol: "mg/dL",
    bp: "mmHg",
  };

  const visibleItems = payload.filter(
    (item: any) => item.value !== undefined && item.value !== null
  );

  if (!visibleItems.length) return null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-lg">
      <p className="text-xs font-semibold text-slate-500 mb-2">
      {new Date(label).toLocaleDateString("en-GB")}
      </p>

      {visibleItems.map((item: any) => (
        <div
          key={item.dataKey}
          className="flex items-center justify-between gap-4 text-sm"
        >
          <span style={{ color: item.stroke }}>
            {item.name}
          </span>
          <span className="font-semibold text-slate-900">
            {item.value} {units[item.dataKey] ?? ""}
          </span>
        </div>
      ))}
    </div>
  );
}

const getAxisForMetric = (key: string, series: any[]) => {
  const values = series
    .map((d) => d[key])
    .filter((v) => typeof v === "number");

  if (!values.length) return "left";

  const max = Math.max(...values);

  // small-range metrics (HbA1c, ratios, scores)
  if (max <= 20) return "right";

  // large-range metrics (BP, glucose, cholesterol)
  return "left";
};

export default function PatientPage() {
  const router = useRouter();

  /* ================= STATE ================= */
  const [token, setToken] = useState("");
  const [patientId, setPatientId] = useState("");
  const [loadingData, setLoadingData] = useState(false);

  const [totalReports, setTotalReports] = useState<number>(0);
  const [lastUpdated, setLastUpdated] = useState<string>("—");

  const [summary, setSummary] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [chatLoading, setChatLoading] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const [healthStatus, setHealthStatus] = useState<string>("Reviewing");

  const metricKeys = useMemo(() => {
    const keys = new Set<string>();
  
    reports.forEach((r) => {
      if (r.extracted_data) {
        Object.entries(r.extracted_data).forEach(([k, v]) => {
          if (
            typeof v === "number" &&
            !EXCLUDED_ANALYTICS_KEYS.includes(k.toLowerCase())
          ) {
            keys.add(k);
          }
        });
      }
    });
  
    return Array.from(keys);
  }, [reports]);  

  /* ================= GRAPH LOGIC (FIXED) ================= */
  const historicalSeries = useMemo(() => {
    if (!reports.length || metricKeys.length === 0) return [];
  
    return reports
      .filter((r) => r.extracted_data)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      )
      .map((r) => ({
        date: new Date(r.created_at).toLocaleString("en-GB"),
        ...Object.fromEntries(
          metricKeys
            .map((key) => [key, r.extracted_data?.[key]])
            .filter(([, value]) => typeof value === "number")
        ),
      }));
  }, [reports, metricKeys]);
  

  type PatientReportRow = {
    date: string;
    [key: string]: string | number;
  };
  
  const reportTableData = useMemo<PatientReportRow[]>(() => {
    if (!reports.length || metricKeys.length === 0) return [];
  
    return reports
      .filter(r => r.extracted_data)
      .map((r) => ({
        date: new Date(r.created_at).toLocaleString("en-GB"),
        ...Object.fromEntries(
          metricKeys
            .map((key) => [key, r.extracted_data?.[key]])
            .filter(([, value]) => typeof value === "number")
        ),
      }));
  }, [reports, metricKeys]);  
  
  /* ================= STYLES ================= */
  const styles = `
    @keyframes sound-wave {
      0%, 100% { height: 10px; }
      50% { height: 24px; }
    }
    .wave-bar {
      animation: sound-wave 1s ease-in-out infinite;
      background-color: #0d9488;
      width: 4px;
      border-radius: 9999px;
    }
    .custom-scrollbar::-webkit-scrollbar {
      width: 6px;
    }
    .custom-scrollbar::-webkit-scrollbar-thumb {
      background: #e2e8f0;
      border-radius: 10px;
    }
  `;

  /* ================= AUTH ================= */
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

  /* ================= SPEECH ================= */
  useEffect(() => {
    if (typeof window !== "undefined") {
      const { webkitSpeechRecognition, SpeechRecognition } =
        window as unknown as IWindow;
      const SpeechAPI = SpeechRecognition || webkitSpeechRecognition;

      if (SpeechAPI) {
        const recognition = new SpeechAPI();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";

        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onresult = (event: any) => {
          let transcript = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          setChatInput(transcript);
        };
        recognition.onerror = () => setIsListening(false);
        recognitionRef.current = recognition;
      }
    }
  }, []);

  /* ================= DATA ================= */
  async function loadPatientData(tokenArg?: string, pidArg?: string) {
    const t = tokenArg ?? token;
    const pid = pidArg ?? patientId;
    if (!t || !pid) return;

    setLoadingData(true);
    setError(null);

    try {
      const summaryRes = await fetch(
        `${API_BASE}/summary/${encodeURIComponent(pid)}/patient`,
        { headers: { Authorization: `Bearer ${t}` } }
      );
      const summaryData: SummaryResponse = await summaryRes.json();

      const reportsRes = await fetch(
        `${API_BASE}/reports/by-patient/${encodeURIComponent(pid)}`,
        { headers: { Authorization: `Bearer ${t}` } }
      );

      const reportsData: Report[] = await reportsRes.json();
      setReports(reportsData);
      setTotalReports(reportsData.length);
      setSummary(summaryData.summary ?? null);
      setHealthStatus(summaryData.health_status ?? "Reviewing");

      if (reportsData.length > 0) {
        const latest = reportsData.reduce((a, b) =>
          new Date(a.created_at) > new Date(b.created_at) ? a : b
        );
        setLastUpdated(
          new Date(latest.created_at).toLocaleDateString()
        );
      } else {
        setLastUpdated("—");
      }
    } catch (err: any) {
      setError(err.message ?? "Failed to load data.");
    } finally {
      setLoadingData(false);
    }
  }

  function handleLogout() {
    clearAuth();
    router.replace("/login");
  }

  /* ================= UI ================= */
  return (
    <div className="min-h-screen bg-[#f4f7f9] relative overflow-hidden font-sans custom-scrollbar">
      <style>{styles}</style>

      {/* HEADER */}
      <header className="relative z-10 bg-white/70 backdrop-blur-md border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Patient <span className="text-teal-600">Dashboard</span>
            </h1>
            <p className="text-sm text-slate-500">
              Your personal health overview
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-teal-600 transition"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-6 py-10 space-y-10">

        {/* STATS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { label: "Total Reports", value: loadingData ? "—" : totalReports },
            { label: "Health Status", value: healthStatus},
            { label: "Last Updated", value: loadingData ? "—" : lastUpdated },
          ].map((item, i) => (
            <div
              key={i}
              className="bg-white rounded-[2.5rem] border border-slate-200/60 p-6 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)]"
            >
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                {item.label}
              </p>
              <p
                className={`text-3xl font-bold mt-2 ${
                  item.label === "Health Status"
                    ? item.value === "Normal"
                      ? "text-emerald-600"
                      : item.value === "Monitoring"
                      ? "text-amber-500"
                      : item.value === "Needs Attention"
                      ? "text-red-600"
                      : "text-slate-900"
                    : "text-slate-900"
                }`}
              >
                {item.value}
              </p>
            </div>
          ))}
        </section>

        {/* MINI HEALTH TREND CHARTS (PER METRIC) */}
        {/* HEALTH TREND CHART (ALL METRICS IN ONE GRAPH) */}
        {historicalSeries.length > 0 && metricKeys.length > 0 && (
          <section className="bg-white rounded-[2.5rem] border border-slate-200/60 p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)]">
            <div className="mb-6">
              <h2 className="text-xl font-bold">Health Trends</h2>
              <p className="text-sm text-slate-500">
                Combined view of all clinical metrics
              </p>
            </div>

            <div className="h-[380px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historicalSeries}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickMargin={10} />
                  <YAxis />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />

                  {metricKeys.map((metric, idx) => {
                    const color = METRIC_COLORS[idx % METRIC_COLORS.length];
                    return (
                      <Line
                        key={metric}
                        type="monotone"
                        dataKey={metric}
                        name={metric.toUpperCase()}
                        stroke={color}
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        activeDot={{ r: 5 }}
                        connectNulls
                        isAnimationActive={false}
                      />
                    );
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}


      {/* ALL REPORT VALUES */}
      {reportTableData.length > 0 && metricKeys.length > 0 && (
        <section className="bg-white rounded-[2.5rem] border border-slate-200/60 p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)]">
          <h2 className="text-xl font-bold mb-4">
            All Report Values
          </h2>

          <div className="overflow-auto max-h-[360px]">
            <table className="w-full text-sm border-collapse">
            <thead className="sticky top-0 bg-white border-b z-10">
              <tr>
                {Object.keys(reportTableData[0]).map((key) => (
                  <th
                    key={key}
                    className="text-left px-3 py-2 text-xs uppercase tracking-wider text-slate-500"
                  >
                    {key.toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {reportTableData.map((row, idx) => (
                <tr
                  key={idx}
                  className="border-b last:border-none hover:bg-slate-50"
                >
                  {Object.values(row).map((value, i) => (
                    <td key={i} className="px-3 py-2 whitespace-nowrap">
                      {typeof value === "number" ? value.toFixed(1) : value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        </section>
      )}

        {/* SUMMARY */}
        <section className="bg-white rounded-[2.5rem] border border-slate-200/60 p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)]">
          <h2 className="text-xl font-bold mb-3">Overall Health Summary</h2>
          <div className="text-slate-600 leading-relaxed prose prose-slate max-w-none">
            {summary ? (
               <div dangerouslySetInnerHTML={{ __html: summary.replace(/\n/g, '<br/>') }} />
            ) : (
              "Your overall health summary will update as more reports are added."
            )}
          </div>
        </section>

        {/* REPORTS */}
        <section className="bg-white rounded-[2.5rem] border border-slate-200/60 p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)]">
          <h2 className="text-xl font-bold mb-6">Recent Reports</h2>

          {reports.length ? (
            <ul className="divide-y divide-slate-100">
              {reports.map((r) => (
                <li
                  key={r.id}
                  className="py-4 flex justify-between items-start gap-6 group"
                >
                  {/* LEFT SIDE CONTENT */}
                  <div className="flex-1">
                    <p className="font-semibold text-slate-900 group-hover:text-teal-600 transition-colors">
                      {r.report_type === "image"
                        ? "Imaging Report"
                        : r.report_type === "lab"
                        ? "Laboratory Results"
                        : "Medical Consultation"}
                    </p>

                    <p className="text-xs text-slate-500">
                      Uploaded on {new Date(r.created_at).toLocaleDateString()}
                    </p>

                    {/* IMAGE DISPLAY (ONLY FOR IMAGE REPORTS) */}
                    {r.report_type === "image" && r.file_path && (
                      <img
                      src={`${API_BASE}/${r.file_path}`}
                      alt="Medical report"
                      className="mt-3 w-full max-w-[280px] rounded-lg border border-slate-200 shadow-sm"
                    />                    
                    )}
                  </div>

                  {/* RIGHT SIDE BADGE */}
                  <span className="text-[10px] font-bold px-3 py-1 bg-slate-100 rounded-full uppercase text-slate-400 h-fit">
                    {r.report_type}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500">No reports uploaded yet.</p>
          )}
        </section>

        {/* ACTION */}
        <section>
          <button
            onClick={() => reports.length && router.push("/chat")}
            disabled={reports.length === 0}
            className={`w-full py-5 rounded-2xl font-bold transition-all ${
              reports.length === 0
                ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                : "bg-slate-900 hover:bg-teal-600 text-white shadow-xl shadow-slate-200 hover:shadow-teal-500/30"
            }`}
          >
            Chat with Assistant
          </button>
        </section>
      </main>
    </div>
  );
}