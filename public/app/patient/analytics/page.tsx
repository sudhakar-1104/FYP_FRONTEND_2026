"use client";

import { useEffect, useState, useMemo } from "react";
import { getAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import {
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
} from "recharts";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

/**
 * CLINICAL DATA DICTIONARY
 * Used to compare patient data against standard medical thresholds.
 */
const CLINICAL_THRESHOLDS: Record<string, { min: number; max: number; unit: string; fact: string }> = {
  glucose: { min: 70, max: 100, unit: "mg/dL", fact: "Fasting glucose above 100 mg/dL may indicate pre-diabetes." },
  sugar: { min: 70, max: 100, unit: "mg/dL", fact: "Stable sugar levels reduce the risk of cardiovascular strain." },
  cholesterol: { min: 125, max: 200, unit: "mg/dL", fact: "Total cholesterol should ideally stay below 200 mg/dL for heart health." },
  hemoglobin: { min: 13.5, max: 17.5, unit: "g/dL", fact: "Hemoglobin carries oxygen; low levels can lead to fatigue or anemia." },
};

const PIE_COLORS = ["#6366F1", "#8B5CF6", "#EC4899", "#10B981"];

export default function PatientAnalyticsPage() {
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const auth = getAuth();
    if (!auth?.patientId || !auth.token) {
      router.push("/login");
      return;
    }

    fetch(`${API_BASE}/analytics/patient/${auth.patientId}`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setStats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [router]);

  // Transform distribution data for the compact Donut Chart
  const distributionData = useMemo(() => {
    if (!stats?.report_distribution) return [];
    return Object.entries(stats.report_distribution).map(([name, value]) => ({
      name: name.toUpperCase(),
      value: value as number,
    }));
  }, [stats]);

  // Generate Comparison Data for Interactive Charts
  const comparisonData = useMemo(() => {
    if (!stats?.lab_trends) return [];
    return Object.entries(stats.lab_trends)
      .map(([key, values]: [string, any]) => {
        const lastValue = values[values.length - 1];
        const config = CLINICAL_THRESHOLDS[key.toLowerCase()];
        if (!config) return null;
        return {
          name: key.toUpperCase(),
          patientValue: lastValue,
          threshold: config.max,
          unit: config.unit,
          fact: config.fact,
          status: lastValue > config.max ? "Above" : lastValue < config.min ? "Below" : "Normal",
        };
      })
      .filter(Boolean);
  }, [stats]);

  // Format the last report date to show the Month
  const lastReportMonth = useMemo(() => {
    if (!stats?.latest_report_date) return "N/A";
    return new Date(stats.latest_report_date).toLocaleString("default", { month: "long" });
  }, [stats]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500 font-medium">Loading clinical intelligence...</div>;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12">
      {/* HEADER SECTION */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Health Analytics</h1>
            <p className="text-xs text-slate-500 font-medium">Precision insights from your diagnostic history</p>
          </div>
          <button 
            onClick={() => router.push("/patient")}
            className="px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
          >
            ← Back to Dashboard
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
        {/* BREADCRUMB */}
        <nav className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
          Portal &nbsp; <span className="text-slate-300">/</span> &nbsp; <span className="text-indigo-600">Analytics</span>
        </nav>

        {/* TOP ROW: METRIC CARDS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard icon="📄" title="Total Reports" value={stats?.total_reports ?? 0} subtitle="Longitudinal data points" color="indigo" />
          <StatCard icon="⚡" title="Health Score" value="84%" subtitle="Stability index" color="emerald" />
          <StatCard icon="📅" title="Last Report" value={lastReportMonth} subtitle={stats?.latest_report_date ? new Date(stats.latest_report_date).getFullYear() : "No data"} color="purple" />
        </section>

        {/* SECOND ROW: MAIN GRAPHS & DISTRIBUTION */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* COMPACT DONUT CHART */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-4">Report Composition</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distributionData}
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {distributionData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2">
              {distributionData.map((item, i) => (
                <div key={i} className="flex justify-between items-center text-xs">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                    {item.name}
                  </span>
                  <span className="font-bold text-slate-900">{item.value}</span>
                </div>
              ))}
            </div>
          </section>

          {/* DYNAMIC THRESHOLD COMPARISON CHART */}
          <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-2">Biomarker vs. Threshold</h3>
            <p className="text-xs text-slate-500 mb-6">Real-time comparison of your levels against clinical safe zones</p>
            
            {comparisonData.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F1F5F9" />
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748B' }} />
                    <Tooltip cursor={{ fill: '#F8FAFC' }} />
                    <Bar dataKey="patientValue" name="Your Value" fill="#6366F1" radius={[0, 4, 4, 0]} barSize={20} />
                    <Bar dataKey="threshold" name="Clinical Limit" fill="#E2E8F0" radius={[0, 4, 4, 0]} barSize={10} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center border-2 border-dashed border-slate-100 rounded-xl">
                <p className="text-xs text-slate-400 uppercase font-bold tracking-widest">No lab values detected</p>
              </div>
            )}
          </section>
        </div>

        {/* THIRD ROW: ACTION PLAN SECTION */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="bg-slate-900 px-6 py-4">
            <h2 className="text-white font-bold flex items-center gap-2">
              <span className="animate-pulse">✨</span> Smart Health Insights
            </h2>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-widest">Clinical Observations</h4>
              <ul className="space-y-4">
                {comparisonData.length > 0 ? comparisonData.map((item: any, i) => (
                  <li key={i} className="flex gap-4 p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-lg">{item.patientValue > item.threshold ? "⚠️" : "✅"}</span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Your {item.name} is {item.status.toLowerCase()} limit</p>
                      <p className="text-xs text-slate-500 leading-relaxed mt-1">{item.fact}</p>
                    </div>
                  </li>
                )) : (
                  <li className="text-sm text-slate-500 italic">No biomarker data available for deep analysis.</li>
                )}
              </ul>
            </div>
            
            <div className="space-y-4 border-l border-slate-100 pl-0 md:pl-8">
              <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-widest">Predictive Next Steps</h4>
              <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                <p className="text-sm font-bold text-indigo-900">Action Plan:</p>
                <p className="text-xs text-indigo-700 mt-2 leading-relaxed">
                  Based on your {comparisonData[0]?.name || "reports"}, we recommend scheduling a follow-up test in <b>3 months</b>. 
                  Maintaining consistent hydration will improve the accuracy of your next metabolic panel.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

/* --- REUSABLE UI COMPONENTS --- */

function StatCard({ icon, title, value, subtitle, color }: any) {
  const colorMap: any = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    purple: "bg-purple-50 text-purple-600",
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow group">
      <div className={`w-10 h-10 flex items-center justify-center rounded-xl mb-4 text-xl ${colorMap[color]}`}>
        {icon}
      </div>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
      <div className="flex items-baseline gap-2">
        <p className="text-2xl font-black text-slate-900">{value}</p>
        <p className="text-[10px] font-medium text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}