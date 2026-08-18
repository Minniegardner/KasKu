/**
 * Autentikasi sederhana: hash bcrypt + token sesi (base64 + expiry 12 jam)
 * yang disimpan di localStorage. Route terlindungi dicek lewat `useAuth()`.
 */
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import bcrypt from "bcryptjs";
import { getDB, mutate } from "./db";

const SESSION_KEY = "kasku_session_v1";
const SESSION_TTL = 12 * 60 * 60 * 1000; // 12 jam

interface SessionPayload {
  u: string;
  exp: number;
  sig: string;
}

function sign(u: string, exp: number): string {
  // checksum sederhana (bukan keamanan tingkat server — demo client-side)
  let h = 7;
  const s = `${u}:${exp}:kasku-secret`;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return String(h);
}

export function currentSession(): { username: string } | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const p = JSON.parse(atob(raw)) as SessionPayload;
    if (!p.u || p.exp < Date.now() || p.sig !== sign(p.u, p.exp)) return null;
    return { username: p.u };
  } catch {
    return null;
  }
}

export function login(username: string, password: string): { ok: boolean; error?: string } {
  const user = getDB().users[0];
  if (!user) return { ok: false, error: "Akun belum dibuat. Buka halaman pengaturan." };
  if (username.trim().toLowerCase() !== user.username.toLowerCase()) {
    return { ok: false, error: "Username tidak ditemukan." };
  }
  if (!bcrypt.compareSync(password, user.password)) {
    return { ok: false, error: "Password salah. Coba lagi." };
  }
  const exp = Date.now() + SESSION_TTL;
  const payload: SessionPayload = { u: user.username, exp, sig: sign(user.username, exp) };
  localStorage.setItem(SESSION_KEY, btoa(JSON.stringify(payload)));
  return { ok: true };
}

export function logout(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function changeCredentials(input: {
  oldPassword: string;
  newUsername?: string;
  newPassword?: string;
}): { ok: boolean; error?: string } {
  const user = getDB().users[0];
  if (!user) return { ok: false, error: "Akun tidak ditemukan." };
  if (!bcrypt.compareSync(input.oldPassword, user.password)) {
    return { ok: false, error: "Password lama tidak cocok." };
  }
  const newUsername = input.newUsername?.trim();
  if (newUsername && (newUsername.length < 3 || /\s/.test(newUsername))) {
    return { ok: false, error: "Username minimal 3 karakter tanpa spasi." };
  }
  if (input.newPassword && input.newPassword.length < 6) {
    return { ok: false, error: "Password baru minimal 6 karakter." };
  }
  mutate((d) => {
    const u = d.users[0];
    if (newUsername) u.username = newUsername;
    if (input.newPassword) u.password = bcrypt.hashSync(input.newPassword, 8);
  });
  // perbarui sesi bila username berubah
  if (newUsername) {
    const exp = Date.now() + SESSION_TTL;
    localStorage.setItem(SESSION_KEY, btoa(JSON.stringify({ u: newUsername, exp, sig: sign(newUsername, exp) })));
  }
  return { ok: true };
}

/* ------------------------------ React context ----------------------------- */

interface AuthCtx {
  username: string | null;
  refresh: () => void;
  signOut: () => void;
}

const Ctx = createContext<AuthCtx>({ username: null, refresh: () => {}, signOut: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(() => currentSession()?.username ?? null);
  const refresh = useCallback(() => setUsername(currentSession()?.username ?? null), []);
  const signOut = useCallback(() => {
    logout();
    setUsername(null);
  }, []);
  return <Ctx.Provider value={{ username, refresh, signOut }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  return useContext(Ctx);
}
