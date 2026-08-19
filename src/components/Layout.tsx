/** Kerangka aplikasi: sidebar (desktop) + drawer (mobile) + topbar + outlet. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { setMingguBerjalan, useDB } from "../lib/db";
import { totalKas } from "../lib/payments";
import { formatLongDate, rupiah } from "../lib/format";
import { MadeByTheo, useToast } from "./ui";
import { ICalendar } from "./icons";
import {
  ICoins, IDashboard, ILogout, IMenu, IReceipt, IReport, ISettings, IUsers, IWallet, IX,
} from "./icons";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: IDashboard },
  { to: "/siswa", label: "Data Siswa", icon: IUsers },
  { to: "/pembayaran", label: "Pembayaran", icon: IWallet },
  { to: "/pengeluaran", label: "Pengeluaran", icon: IReceipt },
  { to: "/laporan", label: "Laporan PDF", icon: IReport },
  { to: "/pengaturan", label: "Pengaturan", icon: ISettings },
];

const TITLES: Record<string, { title: string; sub: string }> = {
  "/dashboard": { title: "Dashboard", sub: "Ringkasan kas kelas hari ini" },
  "/siswa": { title: "Data Siswa", sub: "Kelola daftar siswa & riwayat kas" },
  "/pembayaran": { title: "Pembayaran Mingguan", sub: "Catat kas per minggu — bisa mundur ke minggu lama" },
  "/pengeluaran": { title: "Pengeluaran", sub: "Catatan pemakaian uang kas" },
  "/laporan": { title: "Laporan PDF", sub: "Buat laporan resmi per minggu atau rentang" },
  "/pengaturan": { title: "Pengaturan", sub: "Akun, data kelas, backup & restore" },
};

function ChevronDown({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** Chip "Minggu N" di topbar — klik untuk memindahkan minggu berjalan. */
function WeekSwitcher() {
  const db = useDB();
  const { push } = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const berjalan = db.minggu.find((m) => m.status === "berjalan");

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (nomor: number) => {
    setMingguBerjalan(nomor);
    setOpen(false);
    push("success", `Minggu ${nomor} diset sebagai minggu berjalan.`);
  };

  return (
    <div className="relative hidden sm:block" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        title="Atur minggu berjalan"
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset transition active:scale-95 ${
          open
            ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-blue-600"
            : "bg-blue-600/10 text-blue-700 ring-blue-600/20 hover:bg-blue-600/20"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse-dot" />
        Minggu {berjalan?.nomor ?? "—"}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-[304px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 animate-pop">
          <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <p className="font-display text-sm font-bold text-slate-900">Atur Minggu Berjalan</p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              Minggu sebelumnya otomatis berstatus <b className="text-slate-700">Selesai</b> — tunggakannya tetap tercatat &amp; bisa diedit kapan saja.
            </p>
          </div>
          <div className="grid max-h-60 grid-cols-8 gap-1 overflow-y-auto strip-scroll p-3">
            {db.minggu.map((m) => (
              <button
                key={m.id}
                onClick={() => pick(m.nomor)}
                title={`Minggu ${m.nomor} — ${m.status.replace(/_/g, " ")}`}
                className={`tabular grid h-8 place-items-center rounded-lg text-[11px] font-bold transition hover:scale-110 active:scale-95 ${
                  m.status === "berjalan"
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-2 ring-blue-300"
                    : m.status === "selesai"
                      ? "bg-slate-800 text-slate-200 hover:bg-slate-700"
                      : "bg-white text-slate-400 ring-1 ring-inset ring-slate-200 hover:bg-blue-50 hover:text-blue-600 hover:ring-blue-300"
                }`}
              >
                {m.nomor}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 border-t border-slate-100 px-4 py-2.5 text-[10px] font-semibold text-slate-500">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-blue-600" /> Berjalan</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-slate-800" /> Selesai</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-white ring-1 ring-inset ring-slate-300" /> Belum mulai</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-600 shadow-lg shadow-blue-600/40">
        <ICoins className="h-5 w-5 text-white" />
      </div>
      <div className="leading-tight">
        <p className="font-display text-lg font-bold tracking-tight text-white">KasKu</p>
        <p className="text-[11px] font-medium text-slate-400">Buku Kas Kelas Digital</p>
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const db = useDB();
  const { username, signOut } = useAuth();
  const navigate = useNavigate();
  const { saldo, pemasukan, pengeluaran } = totalKas(db);

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-6 pt-6">
        <Brand />
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-blue-600 text-white shadow-md shadow-blue-900/40"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`
            }
          >
            <item.icon className="h-[18px] w-[18px] shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 px-4 pb-5">
        <div className="rounded-xl bg-white/5 p-4 ring-1 ring-inset ring-white/10">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Saldo Kas</p>
          <p className="tabular mt-1 font-display text-xl font-bold text-white">{rupiah(saldo)}</p>
          <div className="mt-2 flex justify-between text-[11px]">
            <span className="font-medium text-green-400">↑ {rupiah(pemasukan)}</span>
            <span className="font-medium text-red-400">↓ {rupiah(pengeluaran)}</span>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-inset ring-white/10">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-700 font-display text-xs font-bold text-white">
              {(username ?? "?").slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-white">{username}</p>
              <p className="text-[11px] text-slate-400">Bendahara</p>
            </div>
          </div>
          <button
            onClick={() => { signOut(); navigate("/login"); }}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/15 hover:text-red-400"
            title="Keluar"
            aria-label="Keluar dari aplikasi"
          >
            <ILogout className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const db = useDB();
  const meta = TITLES[location.pathname] ?? { title: "KasKu", sub: "" };
  const { saldo } = totalKas(db);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setDrawer(false);
  }, [location.pathname]);

  return (
    <div className="min-h-full">
      {/* Sidebar desktop */}
      <aside className="dot-grid fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-slate-900 lg:flex">
        <SidebarContent />
      </aside>

      {/* Drawer mobile */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60 animate-fade" onClick={() => setDrawer(false)} />
          <div className="dot-grid absolute inset-y-0 left-0 w-72 bg-slate-900 shadow-2xl animate-slide-in">
            <button
              onClick={() => setDrawer(false)}
              className="absolute right-3 top-5 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Tutup menu"
            >
              <IX className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      {/* Konten */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-canvas/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3.5 sm:px-6">
            <button
              onClick={() => setDrawer(true)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition hover:bg-slate-50 lg:hidden"
              aria-label="Buka menu"
            >
              <IMenu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-lg font-bold tracking-tight text-slate-900">{meta.title}</h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">{meta.sub}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold text-slate-400 md:flex" title="Tanggal hari ini">
                <ICalendar className="h-3.5 w-3.5" /> {formatLongDate(new Date())}
              </span>
              <WeekSwitcher />
              <span className="tabular inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm">
                <IWallet className="h-3.5 w-3.5 text-blue-600" />
                {rupiah(saldo)}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>

        <footer className="border-t border-slate-200 py-5">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-2.5 px-4 sm:px-6">
            <MadeByTheo />
            <p className="text-center text-[11px] text-slate-400">
              KasKu • {db.settings.namaKelas} — {db.settings.sekolah} • Tahun Ajaran {db.settings.tahunAjaran}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

export function PageIntro({ children }: { children: ReactNode }) {
  return <div className="animate-fade-up">{children}</div>;
}
