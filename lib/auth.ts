

// lib/auth.ts

export type UserRole =
  | "admin"
  | "doctor"
  | "patient"
  | "lab_tech"
  | "lab technician";

export interface AuthInfo {
  token: string | null;
  role: UserRole;
  patientId?: string | null;

  needsPasswordReset?: boolean;
  username?: string;
}

const TOKEN_KEY = "authToken";
const ROLE_KEY = "authRole";
const PATIENT_ID_KEY = "authPatientId";
const RESET_KEY = "authNeedsReset";
const USERNAME_KEY = "authUsername";

export function saveAuth(info: AuthInfo) {
  if (typeof window === "undefined") return;

  // Token
  if (info.token) {
    localStorage.setItem(TOKEN_KEY, info.token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }

  // Role
  localStorage.setItem(ROLE_KEY, info.role);

  // Patient ID
  if (info.patientId) {
    localStorage.setItem(PATIENT_ID_KEY, info.patientId);
  } else {
    localStorage.removeItem(PATIENT_ID_KEY);
  }

  if (info.needsPasswordReset) {
    localStorage.setItem(RESET_KEY, "true");
  } else {
    localStorage.removeItem(RESET_KEY);
  }

  if (info.username) {
    localStorage.setItem(USERNAME_KEY, info.username);
  } else {
    localStorage.removeItem(USERNAME_KEY);
  }
}

export function getAuth(): AuthInfo | null {
  if (typeof window === "undefined") return null;

  const token = localStorage.getItem(TOKEN_KEY);
  const role = localStorage.getItem(ROLE_KEY) as UserRole | null;
  const patientId = localStorage.getItem(PATIENT_ID_KEY);
  const needsPasswordReset = localStorage.getItem(RESET_KEY) === "true";
  const username = localStorage.getItem(USERNAME_KEY) ?? undefined;

  // Only valid if BOTH token and role exist
  if (!token || !role) return null;

  return {
    token,
    role,
    patientId,
    needsPasswordReset,
    username,
  };
}


export function clearAuth() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(PATIENT_ID_KEY);
  localStorage.removeItem(RESET_KEY);
  localStorage.removeItem(USERNAME_KEY);
}