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

  // Create-user form state
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("patient");
  const [newPatientId, setNewPatientId] = useState("");

  // 1) Check auth + role
  useEffect(() => {
    const auth = getAuth();

    if (!auth || auth.role !== "admin") {
      router.replace("/login");
      return;
    }

    setToken(auth.token);
  }, [router]);

  // 2) Fetch users when we have token
  useEffect(() => {
    if (!token) return;

    const fetchUsers = async () => {
      setLoadingUsers(true);
      setError(null);

      try {
        const res = await fetch(`${API_BASE}/admin/users`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || "Failed to fetch users");
        }

        const data: User[] = await res.json();
        setUsers(data);
      } catch (err: any) {
        setError(err.message || "Something went wrong while fetching users");
      } finally {
        setLoadingUsers(false);
      }
    };

    fetchUsers();
  }, [token]);

  // 3) Create new user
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
          // Only set patient_id if creating a patient
          patient_id:
            newRole === "patient" && newPatientId.trim().length > 0
              ? newPatientId.trim()
              : null,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Failed to create user");
      }

      // Reset form
      setNewUsername("");
      setNewPassword("");
      setNewRole("patient");
      setNewPatientId("");

      // Re-fetch users
      const listRes = await fetch(`${API_BASE}/admin/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (listRes.ok) {
        const listData: User[] = await listRes.json();
        setUsers(listData);
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong while creating user");
    }
  }

  function handleLogout() {
    clearAuth();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between px-6 py-4 border-b bg-white">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Admin Dashboard
          </h1>
          <p className="text-xs text-slate-500">
            Manage doctors, patients, and lab technicians.
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="text-xs px-3 py-1.5 rounded-full border border-slate-300 hover:bg-slate-100"
        >
          Logout
        </button>
      </header>

      {/* Main content */}
      <main className="flex-1 p-6 flex flex-col gap-6 max-w-5xl mx-auto w-full">
        {error && (
          <div className="text-sm text-red-600 border border-red-200 bg-red-50 px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        {/* Create User Card */}
        <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
          <h2 className="text-lg font-semibold mb-1">Create New User</h2>
          <p className="text-xs text-slate-500 mb-4">
            Add doctors, patients, lab technicians, or other admins.
          </p>

          <form
            onSubmit={handleCreateUser}
            className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm"
          >
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-600">
                Username
              </label>
              <input
                className="border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-sky-200"
                placeholder="e.g. dr_smith"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-600">
                Password
              </label>
              <input
                type="password"
                className="border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-sky-200"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-600">
                Role
              </label>
              <select
                className="border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-sky-200"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
                <option value="lab_tech">Lab Technician</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            {/* Only show patient ID when creating a patient */}
            {newRole === "patient" && (
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-600">
                  Patient ID (link to existing patient)
                </label>
                <input
                  className="border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-sky-200"
                  placeholder="e.g. P00123"
                  value={newPatientId}
                  onChange={(e) => setNewPatientId(e.target.value)}
                />
              </div>
            )}

            <div className="md:col-span-2 flex justify-end mt-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-sky-600 text-white font-medium text-sm hover:bg-sky-700 transition"
              >
                Create User
              </button>
            </div>
          </form>
        </section>

        {/* Users List */}
        <section className="bg-white rounded-2xl shadow-sm p-5 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold">All Users</h2>
              <p className="text-xs text-slate-500">
                Registered doctors, patients and lab technicians.
              </p>
            </div>
            {loadingUsers && (
              <span className="text-xs text-slate-500">Loading...</span>
            )}
          </div>

          {users.length === 0 && !loadingUsers ? (
            <p className="text-sm text-slate-500">No users found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-slate-500">
                    <th className="py-2 pr-4 font-semibold">ID</th>
                    <th className="py-2 pr-4 font-semibold">Username</th>
                    <th className="py-2 pr-4 font-semibold">Role</th>
                    <th className="py-2 pr-4 font-semibold">Patient ID</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b last:border-0">
                      <td className="py-2 pr-4">{u.id}</td>
                      <td className="py-2 pr-4">{u.username}</td>
                      <td className="py-2 pr-4 capitalize">
                        {u.role.replace("_", " ")}
                      </td>
                      <td className="py-2 pr-4">
                        {u.patient_id || (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
