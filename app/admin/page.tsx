"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuth, clearAuth } from "@/lib/auth";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

type UserRole = "admin" | "doctor" | "patient" | "lab_tech" | "lab technician";

interface User {
  id: number;
  username: string;
  role: UserRole;
  patient_id?: string | null;
}

export default function AdminPage() {
  const router = useRouter();

  const [token, setToken] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("patient");
  const [newPatientId, setNewPatientId] = useState("");

  useEffect(() => {
    const auth = getAuth();
    if (!auth || auth.role !== "admin") {
      router.replace("/login");
      return;
    }
    setToken(auth.token);
  }, [router]);

  useEffect(() => {
    if (!token) return;

    const fetchUsers = async () => {
      setLoadingUsers(true);
      setError(null);

      try {
        const res = await fetch(`${API_BASE}/admin/users`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || "Failed to fetch users");
        }

        const data: User[] = await res.json();
        setUsers(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoadingUsers(false);
      }
    };

    fetchUsers();
  }, [token]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;

    setError(null);

    try {
      const res = await fetch(`${API_BASE}/admin/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: newUsername,
          password: newPassword,
          role: newRole === "lab technician" ? "lab_tech" : newRole,
          patient_id:
            newRole === "patient" && newPatientId.trim()
              ? newPatientId.trim()
              : null,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Failed to create user");
      }

      setNewUsername("");
      setNewPassword("");
      setNewRole("patient");
      setNewPatientId("");

      const listRes = await fetch(`${API_BASE}/admin/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (listRes.ok) setUsers(await listRes.json());
    } catch (err: any) {
      setError(err.message);
    }
  }

  function handleLogout() {
    clearAuth();
    router.push("/login");
  }

  return (
    <div className="min-h-screen w-full bg-[#f4f7f9] text-slate-900 overflow-hidden relative font-sans">

      {/* MEDICAL BACKGROUND */}
      <div className="absolute inset-0 z-0 opacity-40">
        <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-teal-200/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] bg-blue-200/40 rounded-full blur-[100px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px]" />
      </div>

      {/* NAVBAR */}
      <nav className="relative z-20 bg-white/70 backdrop-blur-md border-b border-slate-200/60">
        <div className="max-w-6xl mx-auto px-8 h-20 flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-tight">
            Admin <span className="text-teal-600">Console</span>
          </h1>
          <button
            onClick={handleLogout}
            className="text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-teal-600 transition"
          >
            Logout
          </button>
        </div>
      </nav>

      {/* MAIN */}
      <main className="relative z-10 max-w-6xl mx-auto p-8 flex flex-col gap-12">

        {error && (
          <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" />
            {error}
          </div>
        )}

        {/* CREATE USER */}
        <section className="bg-white border border-slate-200/60 rounded-[2.5rem] p-10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)]">
          <h2 className="text-2xl font-bold mb-8">
            Provision <span className="text-teal-600">User</span>
          </h2>

          <form onSubmit={handleCreateUser} className="grid md:grid-cols-2 gap-6">
            {[
              ["Username", newUsername, setNewUsername, "text"],
              ["Password", newPassword, setNewPassword, "password"],
            ].map(([label, value, setter, type]: any) => (
              <div key={label} className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-slate-400 ml-1">
                  {label}
                </label>
                <input
                  type={type}
                  value={value}
                  onChange={(e) => setter(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                  required
                />
              </div>
            ))}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-widest text-slate-400 ml-1">
                Role
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
                <option value="lab_tech">Lab Technician</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            {newRole === "patient" && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-slate-400 ml-1">
                  Patient ID
                </label>
                <input
                  value={newPatientId}
                  onChange={(e) => setNewPatientId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                />
              </div>
            )}

            <div className="md:col-span-2 flex justify-end pt-4">
              <button className="bg-slate-900 hover:bg-teal-600 text-white font-bold px-10 py-5 rounded-2xl transition-all shadow-xl shadow-slate-200 hover:shadow-teal-500/30 active:scale-[0.98]">
                Create User
              </button>
            </div>
          </form>
        </section>

        {/* USERS TABLE */}
        <section className="bg-white border border-slate-200/60 rounded-[2.5rem] p-10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)]">
          <h2 className="text-2xl font-bold mb-6">
            User <span className="text-teal-600">Registry</span>
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-widest text-slate-400">
                <tr>
                  <th className="text-left py-3">ID</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th className="text-right">Patient ID</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-slate-100">
                    <td className="py-4 font-mono text-slate-400">#{u.id}</td>
                    <td className="font-semibold">{u.username}</td>
                    <td className="capitalize">{u.role.replace("_", " ")}</td>
                    <td className="text-right font-mono">
                      {u.patient_id ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
