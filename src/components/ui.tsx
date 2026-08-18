/** Kit UI bersama: toast, modal, konfirmasi, tombol, badge, input, empty state. */
import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from "react";
import { IAlert, ICircleCheck, IInfo, IX } from "./icons";
import type { StatusBayar, StatusMinggu } from "../lib/types";

/* --------------------------------- Toast ---------------------------------- */

type ToastType = "success" | "error" | "info";
interface ToastItem { id: number; type: ToastType; msg: string }

const ToastCtx = createContext<{ push: (type: ToastType, msg: string) => void }>({ push: () => {} });
export const useToast = () => useContext(ToastCtx);

const toastStyle: Record<ToastType, { border: string; icon: ReactNode }> = {
  success: { border: "border-l-green-600", icon: <ICircleCheck className="h-5 w-5 shrink-0 text-green-600" /> },
  error: { border: "border-l-red-600", icon: <IAlert className="h-5 w-5 shrink-0 text-red-600" /> },
  info: { border: "border-l-blue-600", icon: <IInfo className="h-5 w-5 shrink-0 text-blue-600" /> },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const push = useCallback((type: ToastType, msg: string) => {
    const id = ++idRef.current;
    setItems((prev) => [...prev.slice(-3), { id, type, msg }]);
    window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border border-slate-200 border-l-4 bg-white p-3 shadow-lg shadow-slate-900/10 animate-toast-in ${toastStyle[t.type].border}`}
            role="status"
          >
            {toastStyle[t.type].icon}
            <p className="flex-1 text-sm font-medium text-slate-700">{t.msg}</p>
            <button
              onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
              className="rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tutup notifikasi"
            >
              <IX className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* --------------------------------- Modal ---------------------------------- */

export function Modal({
  open, onClose, title, subtitle, children, footer, wide,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-slate-900/55 animate-fade" onClick={onClose} />
      <div
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl animate-pop sm:rounded-xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600" aria-label="Tutup">
            <IX className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------ Confirm dialog ----------------------------- */

export function Confirm({
  open, title, message, confirmLabel = "Hapus", onConfirm, onClose,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2 text-red-700">
          <IAlert className="h-5 w-5" /> {title}
        </span>
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button variant="danger" onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-slate-600">{message}</p>
    </Modal>
  );
}

/* --------------------------------- Button --------------------------------- */

type Variant = "primary" | "dark" | "outline" | "ghost" | "danger" | "dangerSoft" | "success" | "successSoft";
const variants: Record<Variant, string> = {
  primary: "bg-blue-600 text-white shadow-sm shadow-blue-600/25 hover:bg-blue-700 active:scale-[0.98]",
  dark: "bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.98]",
  outline: "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 active:scale-[0.98]",
  ghost: "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900",
  danger: "bg-red-600 text-white shadow-sm shadow-red-600/25 hover:bg-red-700 active:scale-[0.98]",
  dangerSoft: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200 hover:bg-red-100",
  success: "bg-green-600 text-white shadow-sm shadow-green-600/25 hover:bg-green-700 active:scale-[0.98]",
  successSoft: "bg-green-50 text-green-700 ring-1 ring-inset ring-green-200 hover:bg-green-100",
};

export function Button({
  variant = "primary", size = "md", className = "", ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "px-2.5 py-1.5 text-xs", md: "px-3.5 py-2 text-sm", lg: "px-5 py-2.5 text-sm" };
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${variants[variant]} ${className}`}
      {...rest}
    />
  );
}

/* --------------------------------- Badge ---------------------------------- */

export function StatusBadge({ status }: { status: StatusBayar }) {
  if (status === "lunas")
    return <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-700"><span className="h-1.5 w-1.5 rounded-full bg-green-600" />Lunas</span>;
  if (status === "sebagian")
    return <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Sebagian</span>;
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700"><span className="h-1.5 w-1.5 rounded-full bg-red-500" />Belum</span>;
}

export function MingguBadge({ status }: { status: StatusMinggu }) {
  if (status === "berjalan")
    return <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-semibold text-white"><span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse-dot" />Berjalan</span>;
  if (status === "selesai")
    return <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600"><span className="h-1.5 w-1.5 rounded-full bg-slate-500" />Selesai</span>;
  return <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-xs font-semibold text-slate-400"><span className="h-1.5 w-1.5 rounded-full bg-slate-300" />Belum mulai</span>;
}

/* ------------------------------ Form controls ------------------------------ */

export function Field({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

const controlCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25";

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${controlCls} ${className}`} {...rest} />;
}
export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`${controlCls} ${className}`} {...rest}>{children}</select>;
}
export function Textarea({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${controlCls} ${className}`} {...rest} />;
}

/* -------------------------------- Empty state ------------------------------ */

export function EmptyState({ icon, title, desc, children }: { icon: ReactNode; title: string; desc: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">{icon}</div>
      <h3 className="font-display text-base font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{desc}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

/* ------------------------------ Badge "made by" ----------------------------- */

function Sunglasses({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="6" cy="15" r="4" />
      <circle cx="18" cy="15" r="4" />
      <path d="M14 15a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />
      <path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2" />
      <path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2" />
    </svg>
  );
}

/** Tag kredit "Dibuat sama Theo 😎" — dipakai di footer aplikasi & halaman login. */
export function MadeByTheo({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full bg-slate-900 py-1.5 pl-3 pr-4 text-xs font-bold text-white shadow-md shadow-slate-900/20 ring-1 ring-inset ring-white/10 transition duration-200 hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-lg active:translate-y-0 ${className}`}
      title="KasKu dibuat oleh Theo"
    >
      <Sunglasses className="h-4 w-4 text-blue-400" />
      Dibuat sama Theo
      <span aria-hidden="true">😎</span>
    </span>
  );
}

/* --------------------------------- Lainnya --------------------------------- */

export function Progress({ value, max, tone = "blue" }: { value: number; max: number; tone?: "blue" | "green" | "red" }) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  const tones = { blue: "bg-blue-600", green: "bg-green-600", red: "bg-red-500" };
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
      <div className={`h-full rounded-full transition-all duration-700 ease-out ${tones[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Angka yang beranimasi saat berubah (saldo, total). */
export function useCountUp(target: number, duration = 650): number {
  const [val, setVal] = useState(target);
  const prevRef = useRef(target);
  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = target;
    if (from === target) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(from + (target - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}
