"use client";

import { useEffect, useState, useMemo, Fragment } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getAuth } from "@/lib/auth";

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  XAxis,
  YAxis,
  BarChart,
  Bar,
} from "recharts";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444"];
// Biomarkers we do NOT want to visualize
const EXCLUDED_ANALYTICS_KEYS = ["age", "embedding_id"];
type ReportRow = {
  date: string;
  [key: string]: number | string;
};

// ---------------- TREND INTERPRETATION HELPER ----------------
function getTrendLabel(value: number) {
  if (value < -1)
    return { text: "Improved", color: "text-green-600", icon: "↓" };

  if (value > 1)
    return { text: "Worsened", color: "text-red-600", icon: "↑" };

  return { text: "Stable", color: "text-slate-500", icon: "→" };
}

export default function DoctorPatientAnalyticsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientId = searchParams.get("patient");

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showOriginal, setShowOriginal] = useState<Record<number, boolean>>({});

  /* ================= AUTH + LOAD ================= */
  useEffect(() => {
    const auth = getAuth();
    if (!auth?.token || !patientId) {
      router.replace("/doctor");
      return;
    }
  
    setLoading(true);
  
    fetch(`${API_BASE}/analytics/doctor/${patientId}`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((analyticsData) => {
        setData(analyticsData);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => setLoading(false));    
  
  }, [patientId, router]);
    
  /* ================= NORMALIZATION ================= */
  const reportComposition = useMemo(() => {
    if (!data?.report_distribution) return [];
    return Object.entries(data.report_distribution).map(
      ([name, value]: any) => ({
        name: name.toUpperCase(),
        value,
      })
    );
  }, [data]);

  const biomarkers = useMemo(() => {
    if (!data?.lab_aggregates) return [];
  
    return Object.entries(data.lab_aggregates)
      .filter(([name]) => !EXCLUDED_ANALYTICS_KEYS.includes(name.toLowerCase()))
      .map(([name, stats]: any) => ({
        name: name.toUpperCase(),
        value: stats.avg,
      }));
  }, [data]);
  

  const vitalTrends = Array.isArray(data?.vital_trends)
    ? data.vital_trends
    : [];

  const riskTrend = Array.isArray(data?.risk_trend)
    ? data.risk_trend
    : [];

  const deltaMetrics = useMemo(() => {
    if (!Array.isArray(data?.numerical_reports)) return [];
    if (data.numerical_reports.length < 2) return [];
  
    const prev = data.numerical_reports[data.numerical_reports.length - 2];
    const curr = data.numerical_reports[data.numerical_reports.length - 1];
  
    return Object.keys(curr)
      .filter(
        (k) =>
          k !== "date" &&
          typeof curr[k] === "number" &&
          !EXCLUDED_ANALYTICS_KEYS.includes(k.toLowerCase())
      )
      .map((key) => ({
        name: key.toUpperCase(),
        prev: prev[key],
        curr: curr[key],
        diff: curr[key] - prev[key],
      }));
  }, [data]);
  
  const historicalSeries = useMemo(() => {
    if (!Array.isArray(data?.numerical_reports)) return [];
  
    return data.numerical_reports
      .slice() // prevent mutation
      .sort(
        (a: any, b: any) =>
          new Date(a.date).getTime() - new Date(b.date).getTime()
      )
      .map((report: any) => ({
        date: new Date(report.date).toLocaleDateString("en-GB"),
        ...Object.fromEntries(
          Object.entries(report).filter(
            ([key, value]) =>
              key !== "date" &&
              typeof value === "number" &&
              !EXCLUDED_ANALYTICS_KEYS.includes(key.toLowerCase())
          )
        ),
      }));
  }, [data]);    

  const reportTableData = useMemo<ReportRow[]>(() => {
    if (!Array.isArray(data?.numerical_reports)) return [];
  
    return data.numerical_reports
      .slice()
      .sort(
        (a: any, b: any) =>
          new Date(a.date).getTime() - new Date(b.date).getTime()
      )
      .map((report: any) => ({
        date: new Date(report.date).toLocaleString("en-GB"),
        ...Object.fromEntries(
          Object.entries(report).filter(
            ([key, value]) =>
              key !== "date" &&
              typeof value === "number" &&
              !EXCLUDED_ANALYTICS_KEYS.includes(key.toLowerCase())
          )
        ),
      }));
  }, [data]);
  
  const percentageChanges = deltaMetrics.map((m) => ({
    name: m.name,
    value:
      m.prev && m.prev !== 0
        ? ((m.curr - m.prev) / m.prev) * 100
        : 0,
  }));  

  /* ================= DATA TYPE FLAGS ================= */
  const hasNumericalData =
  Array.isArray(data?.numerical_reports) &&
  data.numerical_reports.some((r: ReportRow) =>
    Object.keys(r).some(
      (k: string) =>
        k !== "date" && k.toLowerCase() !== "embedding_id"
    )
  );

  const hasImageData = Array.isArray(data?.image_analytics) && data.image_analytics.length > 0;

  const hasAnyAnalytics = hasNumericalData || hasImageData;

  /* ================= LOAD STATE ================= */
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        Loading patient analytics…
      </div>
    );
  }

  if (!hasNumericalData && !hasImageData) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        This patient has only textual reports.
        No analytics can be generated.
      </div>
    );
  }  

  /* ================= UI ================= */
  return (
    <div className="min-h-screen bg-[#f4f7f9] text-slate-900 relative overflow-hidden">
      {/* BACKGROUND */}
      <div className="absolute inset-0 opacity-40 pointer-events-none">
        <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-teal-200/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] bg-blue-200/40 rounded-full blur-[100px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px]" />
      </div>

      {/* HEADER */}
      <header className="relative z-20 bg-white/80 backdrop-blur border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-8 py-6 flex justify-between">
          <div>
            <h1 className="text-2xl font-black tracking-tight">
              Health <span className="text-teal-600">Analytics</span>
            </h1>
            <p className="text-sm text-slate-500">
              Precision insights from diagnostic history
            </p>
            <p className="text-xs mt-1 text-slate-400">
              Patient ID: <span className="font-semibold">{patientId}</span>
            </p>
          </div>

          <button
            onClick={() => router.push("/doctor")}
            className="text-sm font-semibold text-teal-600 hover:underline"
          >
            ← Back to Dashboard
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-8 py-10 space-y-10">
        {/* KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-4 gap-6">
          <Kpi title="Total Reports" value={data.total_reports ?? 0} />

          {hasNumericalData ? (
            <>
              <Kpi
                title="Health Score"
                value={`${data.health_score}%`}
                help="Calculated using rule-based analysis of laboratory biomarkers exceeding standard clinical thresholds. This is an indicator, not a diagnosis."
              />

              <Kpi
                title="Risk Level"
                value={data.risk_level}
                danger
                help="Risk level is derived from the number of abnormal biomarkers relative to standard reference ranges."
              />
            </>
          ) : (
            <Kpi title="Analytics" value="Not Available" />
          )}

          <Kpi title="Last Report" value={data.last_report ?? "N/A"} />
        </section>

        {/* CHARTS */}
        {hasNumericalData && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Full Historical Trends */}
          {historicalSeries.length > 1 && (
            <ChartCard title="Biomarker Trends Over Time">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historicalSeries}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip
                    labelFormatter={(label) => `Report Date: ${label}`}
                  />
                  {Object.keys(historicalSeries[0])
                    .filter((k) => k !== "date")
                    .map((key, idx) => (
                      <Line
                        key={key}
                        type="monotone"
                        dataKey={key}
                        stroke={COLORS[idx % COLORS.length]}
                        strokeWidth={2}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                        connectNulls={false}
                      />
                    ))}
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          )}

          {/* Biomarker Averages */}
          <ChartCard title="Biomarker Averages">
            <BarChartWrapper data={biomarkers} />
          </ChartCard>

          {/* Change Since Previous */}
          {deltaMetrics.length > 0 && (
            <ChartCard title="Change Since Previous Report">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deltaMetrics}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="prev" fill="#94a3b8" name="Previous" />
                  <Bar dataKey="curr" fill="#6366f1" name="Current" />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          )}

          {/* Percentage Change */}
          {percentageChanges.length > 0 && (
            <ChartCard title="Percentage Change Since Last Report">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={percentageChanges}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis unit="%" />
                  <Tooltip
                    formatter={(value) =>
                      typeof value === "number"
                        ? `${value.toFixed(1)}%`
                        : value
                    }
                  />
                  <Bar dataKey="value" fill="#22c55e" />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          )}

          {/* Change Interpretation */}
          {percentageChanges.length > 0 && (
            <ChartCard title="Change Interpretation">
              <div className="space-y-3">
                {percentageChanges.map((m) => {
                  const trend = getTrendLabel(m.value);

                  return (
                    <div
                      key={m.name}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="font-semibold">{m.name}</span>

                      <span className={`${trend.color} flex items-center gap-1`}>
                        {trend.icon}
                        {trend.text} ({m.value.toFixed(1)}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </ChartCard>
          )}

          {/* All Reports – Raw Values */}
          {reportTableData.length > 0 && (
            <ChartCard title="All Reports – Raw Values">
              <div className="overflow-auto h-full">
                <table className="w-full text-sm border-collapse">
                  <thead className="sticky top-0 bg-white z-10">
                    <tr className="border-b">
                      {Object.keys(reportTableData[0]).map((key) => (
                        <th
                          key={key}
                          className="text-left px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                          {key.toUpperCase()}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                  {reportTableData.map((row: ReportRow, idx: number) => (
                      <tr
                        key={idx}
                        className="border-b last:border-none hover:bg-slate-50"
                      >
                        {Object.values(row).map((value: any, i) => (
                          <td key={i} className="px-3 py-2 whitespace-nowrap">
                            {typeof value === "number"
                              ? value.toFixed(1)
                              : value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ChartCard>
          )}
        </section>
      )}

      {/* ================= IMAGING ANALYTICS ================= */}
      {data?.image_analytics?.length > 0 && (
        <section className="bg-white border border-slate-200/60 rounded-2xl shadow-sm p-6">
          <h3 className="text-sm font-bold mb-4">
            Imaging Analytics
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.image_analytics.map((img: any, index: number) => (
            <Fragment key={index}>
              <div className="rounded-2xl p-5 bg-white shadow-sm border border-slate-200/70">
                {/* IMAGE + HEATMAP */}
                <div className="relative flex justify-center items-center bg-black/90 rounded-xl overflow-hidden shadow-inner">
                <img
                  src={`${API_BASE}/${showOriginal[index] ? img.original_path : img.visualization_path}`}
                  alt="Medical scan"
                  className="max-h-[420px] w-auto object-contain rounded-xl"
                />
                </div>

                <div className="mt-3 text-xs">
                  <button
                    onClick={() =>
                      setShowOriginal((prev) => ({
                        ...prev,
                        [index]: !prev[index],
                      }))
                    }
                    className="text-teal-600 font-semibold hover:underline"
                  >
                    {showOriginal[index] ? "View Processed Image" : "View Original Image"}
                  </button>
                </div>

                {/* Clinical Imaging Metrics */}
                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex flex-wrap gap-2">
                  {img.modality && (
                    <span className="px-3 py-1 rounded-full bg-slate-800 text-white font-semibold">
                      Modality: {img.modality}
                    </span>
                  )}

                  {img.severity && (
                    <span className={`px-3 py-1 rounded-full text-white font-semibold ${
                      img.severity === "Extensive"
                        ? "bg-red-600"
                        : img.severity === "Moderate"
                        ? "bg-amber-500"
                        : "bg-green-600"
                    }`}>
                      Severity: {img.severity}
                    </span>
                  )}

                  {img.confidence_score !== null && (
                    <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-semibold">
                      Confidence: {(img.confidence_score * 100).toFixed(0)}%
                    </span>
                  )}

                  {img.uncertainty_level && (
                    <span className={`px-3 py-1 rounded-full text-white font-semibold ${
                      img.uncertainty_level === "Low"
                        ? "bg-green-700"
                        : img.uncertainty_level === "Moderate"
                        ? "bg-amber-600"
                        : "bg-red-700"
                    }`}>
                      Uncertainty: {img.uncertainty_level}
                    </span>
                  )}

                  {img.activation_area_percent !== null && (
                    <span className="px-3 py-1 rounded-full bg-purple-600 text-white font-semibold">
                      Activation: {img.activation_area_percent.toFixed(1)}%
                    </span>
                  )}

                  </div>
                </div>

                {img.summary && (
                  <div className="mt-4 p-4 bg-slate-50 rounded-xl text-sm text-slate-700 whitespace-pre-line border border-slate-200">
                    {img.summary}
                  </div>
                )}
              </div>
            </Fragment>
          ))}
          </div>
        </section>
      )}

        {/* INSIGHTS */}
        {hasAnyAnalytics && (
          <section className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-2xl p-6 text-white shadow-xl">
          <h3 className="text-sm font-bold uppercase tracking-widest mb-4">
            Smart Health Insights
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="text-xs uppercase tracking-widest text-teal-300 mb-2">
                Clinical Observations
              </p>
              <p className="text-sm text-slate-200">
                {data.clinical_observations ??
                  "Patient data indicates stable diagnostic history with intermittent anomalies."}
              </p>
            </div>

            <div className="bg-white/10 rounded-xl p-4">
              <p className="text-xs uppercase tracking-widest text-teal-300 mb-2">
                Predictive Next Steps
              </p>
              <p className="text-sm text-slate-100">
                {data.next_steps ??
                  "Recommend continued monitoring and follow-up testing based on observed trends."}
              </p>
            </div>
          </div>
        </section>
        )}
      </main>
    </div>
  );
}

/* ================= COMPONENTS ================= */

function Kpi({
  title,
  value,
  danger,
  help,
}: {
  title: string;
  value: string | number;
  danger?: boolean;
  help?: string;
}) {
  return (
    <div className="bg-white border border-slate-200/60 rounded-2xl shadow-sm p-6 relative">
      <div className="flex items-center gap-2">
        <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">
          {title}
        </p>

        {help && (
          <span
            title={help}
            className="text-slate-400 cursor-help text-xs"
          >
            ⓘ
          </span>
        )}
      </div>

      <p
        className={`text-2xl font-bold mt-2 ${
          danger ? "text-red-600" : "text-slate-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function ChartCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-slate-200/60 rounded-2xl shadow-sm p-6">
      <h3 className="text-sm font-bold mb-3">{title}</h3>
      <div className="h-72">{children}</div>
    </div>
  );
}

function DonutChart({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} dataKey="value" innerRadius={60} outerRadius={90}>
          {data.map((_: any, i: number) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip />
      </PieChart>
    </ResponsiveContainer>
  );
}

function LineChartWrapper({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="date" />
        <YAxis />
        <Tooltip />
        <Line
          type="monotone"
          dataKey="value"
          stroke="#0d9488"
          strokeWidth={2.5}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function BarChartWrapper({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="value" fill="#6366f1" />
      </BarChart>
    </ResponsiveContainer>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="h-full flex items-center justify-center text-slate-400 text-sm border border-dashed rounded-xl">
      {text}
    </div>
  );
}