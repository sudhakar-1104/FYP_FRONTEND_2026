"use client";

import { useEffect, useState } from "react";
import { getAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";

import {
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";

const COLORS = ["#22C55E", "#FACC15", "#EF4444"];

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

export default function DoctorAnalyticsPage() {
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    const auth = getAuth();
    if (!auth?.token) {
      router.push("/login");
      return;
    }

    fetch(`${API_BASE}/analytics/doctor`, {
      headers: {
        Authorization: `Bearer ${auth.token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load analytics");
        return res.json();
      })
      .then(setStats)
      .catch(console.error);
  }, [router]);

  const riskDistribution =
    stats?.risk_distribution && stats.risk_distribution.length > 0
      ? stats.risk_distribution
      : [
          { name: "Low Risk", value: 0 },
          { name: "Medium Risk", value: 0 },
          { name: "High Risk", value: 0 },
        ];

  const vitalsTrend = [
    { month: "Jan", avgGlucose: 112, avgBP: 118 },
    { month: "Feb", avgGlucose: 118, avgBP: 120 },
    { month: "Mar", avgGlucose: 126, avgBP: 125 },
    { month: "Apr", avgGlucose: 134, avgBP: 130 },
    { month: "May", avgGlucose: 140, avgBP: 135 },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* HEADER */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <h1 className="text-xl font-bold text-slate-900">
            Clinical Analytics
          </h1>
          <p className="text-sm text-slate-500">
            Population-level health overview
          </p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* KPI CARDS */}
        <section className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <p className="text-xs text-slate-500">Total Patients</p>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {stats?.total_patients ?? "—"}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <p className="text-xs text-slate-500">Reports Today</p>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {stats?.reports_today ?? "—"}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <p className="text-xs text-slate-500">High Risk Patients</p>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {
                riskDistribution.find((r: any) => r.name === "High Risk")
                  ?.value ?? "—"
              }
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <p className="text-xs text-slate-500">Avg Blood Glucose</p>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              132 mg/dL
            </p>
          </div>
        </section>

        {/* CHARTS */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* RISK DISTRIBUTION */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Patient Risk Distribution
            </h2>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={60}
                    outerRadius={90}
                    label
                  >
                    {riskDistribution.map(
                      (_: { name: string; value: number }, index: number) => (
                        <Cell key={index} fill={COLORS[index]} />
                      )
                    )}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* VITAL TRENDS */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Average Vital Trends
            </h2>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={vitalsTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="avgGlucose" fill="#6366F1" />
                  <Bar dataKey="avgBP" fill="#22C55E" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* BACK */}
        <div className="flex justify-end">
          <button
            onClick={() => router.push("/doctor")}
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            ← Back to Dashboard
          </button>
        </div>
      </main>
    </div>
  );
}
