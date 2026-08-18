/** Pengeluaran: form input (per minggu atau umum) + daftar, edit & hapus. */
import { useMemo, useState, type FormEvent } from "react";
import { addPengeluaran, deletePengeluaran, updatePengeluaran, useDB } from "../lib/db";
import { formatDateTime, rupiah } from "../lib/format";
import type { Pengeluaran } from "../lib/types";
import { Button, Confirm, EmptyState, Field, Input, Select, useToast } from "../components/ui";
import { IPencil, IPlus, IReceipt, ITrash, IX } from "../components/icons";

export default function PengeluaranPage() {
  const db = useDB();
  const { push } = useToast();

  const berjalan = db.minggu.find((m) => m.status === "berjalan");
  const [keterangan, setKeterangan] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [mingguOpt, setMingguOpt] = useState<string>(String(berjalan?.id ?? "")); // "" = tanpa minggu
  const [editId, setEditId] = useState<number | null>(null);
  const [err, setErr] = useState<{ k?: string; j?: string }>({});
  const [hapus, setHapus] = useState<Pengeluaran | null>(null);

  const total = useMemo(() => db.pengeluaran.reduce((a, p) => a + p.jumlah, 0), [db.pengeluaran]);
  const terurut = useMemo(
    () => [...db.pengeluaran].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [db.pengeluaran]
  );

  const resetForm = () => {
    setKeterangan("");
    setJumlah("");
    setMingguOpt(String(berjalan?.id ?? ""));
    setEditId(null);
    setErr({});
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: { k?: string; j?: string } = {};
    if (keterangan.trim().length < 3) errs.k = "Keterangan minimal 3 karakter.";
    const j = Math.round(Number(jumlah) || 0);
    if (j <= 0) errs.j = "Jumlah harus lebih dari 0.";
    setErr(errs);
    if (Object.keys(errs).length) return;

    const minggu_id = mingguOpt === "" ? null : Number(mingguOpt);
    if (editId !== null) {
      updatePengeluaran(editId, { keterangan: keterangan.trim(), jumlah: j, minggu_id });
      push("success", "Pengeluaran diperbarui.");
    } else {
      addPengeluaran({ keterangan, jumlah: j, minggu_id });
      push("success", `Pengeluaran ${rupiah(j)} tercatat.`);
    }
    resetForm();
  };

  const mulaiEdit = (p: Pengeluaran) => {
    setEditId(p.id);
    setKeterangan(p.keterangan);
    setJumlah(String(p.jumlah));
    setMingguOpt(p.minggu_id === null ? "" : String(p.minggu_id));
    setErr({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      {/* Form */}
      <div className="lg:col-span-2">
        <form onSubmit={submit} className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fade-up">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
              <IReceipt className="h-4 w-4 text-blue-600" />
              {editId !== null ? "Edit Pengeluaran" : "Catat Pengeluaran"}
            </h2>
            {editId !== null && (
              <button type="button" onClick={resetForm} className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700 transition hover:bg-amber-200">
                <IX className="h-3 w-3" /> Batal edit
              </button>
            )}
          </div>

          <Field label="Keterangan" error={err.k}>
            <Input value={keterangan} onChange={(e) => { setKeterangan(e.target.value); setErr((x) => ({ ...x, k: undefined })); }} placeholder="mis. Beli spidol papan tulis" autoFocus />
          </Field>

          <Field label="Jumlah" error={err.j}>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">Rp</span>
              <Input
                type="number" min={0} step={500} value={jumlah}
                onChange={(e) => { setJumlah(e.target.value); setErr((x) => ({ ...x, j: undefined })); }}
                placeholder="0" className="pl-10 tabular font-semibold"
              />
            </div>
          </Field>

          <Field label="Minggu" hint="Pilih 'Tanpa minggu' untuk pengeluaran umum di luar periode mingguan.">
            <Select value={mingguOpt} onChange={(e) => setMingguOpt(e.target.value)}>
              <option value="">Tanpa minggu (Umum)</option>
              {db.minggu.filter((m) => m.status !== "belum_mulai" || m.id === berjalan?.id).map((m) => (
                <option key={m.id} value={m.id}>
                  Minggu {m.nomor}{m.status === "berjalan" ? " — berjalan" : m.status === "selesai" ? "" : ""}
                </option>
              ))}
            </Select>
          </Field>

          <Button type="submit" className="w-full" variant={editId !== null ? "dark" : "primary"}>
            {editId !== null ? "Simpan Perubahan" : (<><IPlus className="h-4 w-4" /> Catat Pengeluaran</>)}
          </Button>

          <div className="rounded-xl bg-slate-50 px-4 py-3 text-center ring-1 ring-inset ring-slate-200">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Total Pengeluaran</p>
            <p className="tabular font-display text-xl font-bold text-red-600">{rupiah(total)}</p>
          </div>
        </form>
      </div>

      {/* Daftar */}
      <div className="space-y-3 lg:col-span-3">
        <p className="text-sm font-medium text-slate-500 animate-fade-up">{terurut.length} transaksi tercatat, terbaru di atas.</p>
        {terurut.length === 0 ? (
          <EmptyState
            icon={<IReceipt className="h-7 w-7" />}
            title="Belum ada pengeluaran"
            desc="Semua uang kas masih utuh. Catat pengeluaran pertama lewat formulir di samping."
          />
        ) : (
          <ul className="space-y-2">
            {terurut.map((p, i) => {
              const nomor = p.minggu_id ? db.minggu.find((m) => m.id === p.minggu_id)?.nomor : null;
              return (
                <li
                  key={p.id}
                  className={`group flex items-center gap-3 rounded-xl border bg-white p-4 shadow-sm transition hover:border-blue-200 hover:shadow animate-fade-up ${editId === p.id ? "border-amber-300 ring-2 ring-amber-200" : "border-slate-200"}`}
                  style={{ animationDelay: `${Math.min(i, 8) * 0.04}s` }}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-500">
                    <IReceipt className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">{p.keterangan}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      {nomor ? (
                        <span className="rounded bg-blue-50 px-1.5 py-px font-bold text-blue-600">Minggu {nomor}</span>
                      ) : (
                        <span className="rounded bg-slate-100 px-1.5 py-px font-bold text-slate-500">Umum</span>
                      )}
                      {formatDateTime(p.created_at)}
                    </p>
                  </div>
                  <span className="tabular shrink-0 font-display text-sm font-bold text-red-600">−{rupiah(p.jumlah)}</span>
                  <div className="flex shrink-0 gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                    <button onClick={() => mulaiEdit(p)} className="rounded-lg p-2 text-slate-400 transition hover:bg-amber-50 hover:text-amber-600" title="Edit"><IPencil className="h-4 w-4" /></button>
                    <button onClick={() => setHapus(p)} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600" title="Hapus"><ITrash className="h-4 w-4" /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Confirm
        open={hapus !== null}
        title="Hapus pengeluaran?"
        message={<><b>{hapus?.keterangan}</b> sebesar <b>{rupiah(hapus?.jumlah ?? 0)}</b> akan dihapus. Saldo kas akan bertambah kembali.</>}
        confirmLabel="Hapus"
        onConfirm={() => {
          if (hapus) {
            deletePengeluaran(hapus.id);
            push("success", "Pengeluaran dihapus, saldo diperbarui.");
          }
        }}
        onClose={() => setHapus(null)}
      />
    </div>
  );
}
