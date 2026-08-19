/**
 * Pengeluaran: statistik, form pencatatan (keterangan, nominal cepat, tanggal,
 * minggu/umum), dan daftar terkelompok per minggu dengan subtotal + pencarian.
 */
import { useMemo, useState, type FormEvent } from "react";
import { addPengeluaran, deletePengeluaran, updatePengeluaran, useDB } from "../lib/db";
import { formatDate, formatDateTime, rupiah, todayISO } from "../lib/format";
import type { Pengeluaran } from "../lib/types";
import { Button, Confirm, EmptyState, Field, Input, Select, useCountUp, useToast } from "../components/ui";
import { ICalendar, IClock, IPencil, IPlus, IReceipt, ISearch, ITrendDown, ITrash, IX } from "../components/icons";

const NOMINAL_CEPAAT = [5000, 10000, 20000, 50000, 100000];

const tglOf = (p: Pengeluaran): string => p.tanggal ?? p.created_at.slice(0, 10);

interface Grup {
  key: string;
  nomor: number | null; // null = umum
  judul: string;
  rentang: string;
  items: Pengeluaran[];
  subtotal: number;
}

export default function PengeluaranPage() {
  const db = useDB();
  const { push } = useToast();
  const berjalan = db.minggu.find((m) => m.status === "berjalan");

  /* ------------------------------- form state ------------------------------ */
  const [keterangan, setKeterangan] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [tanggal, setTanggal] = useState(todayISO());
  const [mingguOpt, setMingguOpt] = useState<string>(String(berjalan?.id ?? "")); // "" = tanpa minggu
  const [editId, setEditId] = useState<number | null>(null);
  const [err, setErr] = useState<{ k?: string; j?: string }>({});
  const [hapus, setHapus] = useState<Pengeluaran | null>(null);

  /* ------------------------------ daftar state ----------------------------- */
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("all");

  const total = useMemo(() => db.pengeluaran.reduce((a, p) => a + p.jumlah, 0), [db.pengeluaran]);
  const totalAnim = useCountUp(total);
  const totalMingguIni = useMemo(
    () => db.pengeluaran.filter((p) => p.minggu_id === berjalan?.id).reduce((a, p) => a + p.jumlah, 0),
    [db.pengeluaran, berjalan]
  );

  const grupTerfilter: Grup[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cocok = db.pengeluaran.filter((p) => !q || p.keterangan.toLowerCase().includes(q));
    const peta = new Map<string, Pengeluaran[]>();
    cocok.forEach((p) => {
      const key = p.minggu_id === null ? "umum" : String(p.minggu_id);
      if (filter !== "all" && key !== filter) return;
      const arr = peta.get(key) ?? [];
      arr.push(p);
      peta.set(key, arr);
    });
    const hasil: Grup[] = [];
    peta.forEach((items, key) => {
      items.sort((a, b) => tglOf(b).localeCompare(tglOf(a)) || b.id - a.id);
      if (key === "umum") {
        hasil.push({ key, nomor: null, judul: "Tanpa Minggu (Umum)", rentang: "Tidak terikat periode mingguan", items, subtotal: items.reduce((a, p) => a + p.jumlah, 0) });
      } else {
        const m = db.minggu.find((x) => x.id === Number(key));
        hasil.push({
          key,
          nomor: m?.nomor ?? null,
          judul: `Minggu ${m?.nomor ?? "?"}`,
          rentang: m?.mulai && m?.selesai ? `${formatDate(m.mulai)} – ${formatDate(m.selesai)}` : "",
          items,
          subtotal: items.reduce((a, p) => a + p.jumlah, 0),
        });
      }
    });
    // minggu terbaru di atas; umum paling bawah
    return hasil.sort((a, b) => (b.nomor ?? -1) - (a.nomor ?? -1));
  }, [db.pengeluaran, db.minggu, query, filter]);

  const totalTerfilter = useMemo(() => grupTerfilter.reduce((a, g) => a + g.subtotal, 0), [grupTerfilter]);
  const mingguAdaTransaksi = useMemo(() => {
    const set = new Set<number>();
    db.pengeluaran.forEach((p) => p.minggu_id !== null && set.add(p.minggu_id));
    return [...set];
  }, [db.pengeluaran]);

  const resetForm = () => {
    setKeterangan("");
    setJumlah("");
    setTanggal(todayISO());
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
      updatePengeluaran(editId, { keterangan: keterangan.trim(), jumlah: j, minggu_id, tanggal: tanggal || undefined });
      push("success", "Pengeluaran diperbarui.");
    } else {
      addPengeluaran({ keterangan, jumlah: j, minggu_id, tanggal: tanggal || todayISO() });
      push("success", `Pengeluaran ${rupiah(j)} tercatat.`);
    }
    resetForm();
  };

  const mulaiEdit = (p: Pengeluaran) => {
    setEditId(p.id);
    setKeterangan(p.keterangan);
    setJumlah(String(p.jumlah));
    setTanggal(tglOf(p));
    setMingguOpt(p.minggu_id === null ? "" : String(p.minggu_id));
    setErr({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const jmlNum = Math.round(Number(jumlah) || 0);

  return (
    <div className="space-y-5">
      {/* Statistik */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="ledger-lines overflow-hidden rounded-2xl bg-slate-900 p-5 text-white shadow-lg shadow-slate-900/15 animate-fade-up">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Total Pengeluaran</p>
            <ITrendDown className="h-4 w-4 text-red-400" />
          </div>
          <p className="tabular mt-2 font-display text-2xl font-bold">{rupiah(totalAnim)}</p>
          <p className="mt-1 text-[11px] text-slate-400">sepanjang pencatatan kas</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fade-up" style={{ animationDelay: "0.06s" }}>
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Minggu Berjalan</p>
            <ICalendar className="h-4 w-4 text-blue-600" />
          </div>
          <p className="tabular mt-2 font-display text-2xl font-bold text-slate-900">{rupiah(totalMingguIni)}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            {berjalan ? `pengeluaran di minggu ${berjalan.nomor}` : "belum ada minggu berjalan"}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fade-up" style={{ animationDelay: "0.12s" }}>
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Jumlah Transaksi</p>
            <IReceipt className="h-4 w-4 text-blue-600" />
          </div>
          <p className="tabular mt-2 font-display text-2xl font-bold text-slate-900">{db.pengeluaran.length}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            {mingguAdaTransaksi.length} minggu terpakai + {db.pengeluaran.some((p) => p.minggu_id === null) ? "ada" : "tanpa"} transaksi umum
          </p>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-5">
        {/* Form */}
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fade-up lg:sticky lg:top-20 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-600/10 text-blue-600">
                <IReceipt className="h-4 w-4" />
              </span>
              {editId !== null ? "Edit Pengeluaran" : "Catat Pengeluaran"}
            </h2>
            {editId !== null && (
              <button type="button" onClick={resetForm} className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700 transition hover:bg-amber-200 active:scale-95">
                <IX className="h-3 w-3" /> Batal edit
              </button>
            )}
          </div>

          <Field label="Keterangan" error={err.k}>
            <Input
              value={keterangan}
              onChange={(e) => { setKeterangan(e.target.value); setErr((x) => ({ ...x, k: undefined })); }}
              placeholder="mis. Beli spidol papan tulis"
              autoFocus
            />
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

          <div className="flex flex-wrap gap-1.5">
            {NOMINAL_CEPAAT.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => { setJumlah(String(jmlNum === n ? 0 : n)); setErr((x) => ({ ...x, j: undefined })); }}
                className={`tabular rounded-full px-3 py-1 text-[11px] font-bold transition active:scale-95 ${
                  jmlNum === n
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                    : "border border-slate-300 bg-white text-slate-600 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
                }`}
              >
                {n / 1000}rb
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal Transaksi">
              <Input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
            </Field>
            <Field label="Minggu">
              <Select value={mingguOpt} onChange={(e) => setMingguOpt(e.target.value)}>
                <option value="">Tanpa minggu (Umum)</option>
                {db.minggu.filter((m) => m.status !== "belum_mulai" || m.id === berjalan?.id).map((m) => (
                  <option key={m.id} value={m.id}>
                    Minggu {m.nomor}{m.status === "berjalan" ? " — berjalan" : ""}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Button type="submit" className="w-full" variant={editId !== null ? "dark" : "primary"}>
            {editId !== null ? "Simpan Perubahan" : (<><IPlus className="h-4 w-4" /> Catat Pengeluaran</>)}
          </Button>

          {mingguOpt === "" && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700 ring-1 ring-inset ring-amber-200">
              Pengeluaran <b>umum</b> tetap memotong saldo kas dan muncul di laporan pada kelompok "Pengeluaran Umum".
            </p>
          )}
        </form>

        {/* Daftar */}
        <div className="space-y-3 lg:col-span-3">
          <div className="flex flex-wrap items-center gap-2 animate-fade-up" style={{ animationDelay: "0.05s" }}>
            <div className="relative min-w-0 flex-1">
              <ISearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari keterangan pengeluaran…"
                className="pl-9"
              />
            </div>
            <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-auto">
              <option value="all">Semua</option>
              <option value="umum">Tanpa minggu</option>
              {mingguAdaTransaksi
                .map((id) => db.minggu.find((m) => m.id === id))
                .filter(Boolean)
                .sort((a, b) => b!.nomor - a!.nomor)
                .map((m) => <option key={m!.id} value={m!.id}>Minggu {m!.nomor}</option>)}
            </Select>
          </div>

          {grupTerfilter.length === 0 ? (
            db.pengeluaran.length === 0 ? (
              <EmptyState
                icon={<IReceipt className="h-7 w-7" />}
                title="Belum ada pengeluaran"
                desc="Semua uang kas masih utuh. Catat pengeluaran pertama lewat formulir di samping."
              />
            ) : (
              <EmptyState
                icon={<ISearch className="h-7 w-7" />}
                title="Tidak ada yang cocok"
                desc="Coba kata kunci lain atau ubah filter minggu."
              >
                <Button variant="outline" size="sm" onClick={() => { setQuery(""); setFilter("all"); }}>Reset Filter</Button>
              </EmptyState>
            )
          ) : (
            <div className="space-y-4">
              <p className="text-xs font-medium text-slate-400 animate-fade-up">
                {grupTerfilter.reduce((a, g) => a + g.items.length, 0)} transaksi ditampilkan • total{" "}
                <span className="tabular font-bold text-red-600">{rupiah(totalTerfilter)}</span>
              </p>
              {grupTerfilter.map((g, gi) => (
                <section key={g.key} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm animate-fade-up" style={{ animationDelay: `${0.08 + gi * 0.05}s` }}>
                  <header className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className={`grid h-8 w-8 place-items-center rounded-lg font-display text-xs font-bold ${g.nomor === null ? "bg-amber-100 text-amber-700" : "bg-blue-600/10 text-blue-700"}`}>
                          {g.nomor === null ? <IReceipt className="h-4 w-4" /> : `M${g.nomor}`}
                        </span>
                        <div>
                          <h3 className="font-display text-sm font-bold text-slate-900">{g.judul}</h3>
                          <p className="text-[11px] text-slate-400">
                            {g.rentang} • {g.items.length} transaksi
                          </p>
                        </div>
                      </div>
                      <span className="tabular font-display text-sm font-bold text-red-600">−{rupiah(g.subtotal)}</span>
                    </div>
                    {/* bar proporsi terhadap total terfilter */}
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${g.nomor === null ? "bg-amber-500" : "bg-blue-600"}`}
                        style={{ width: totalTerfilter > 0 ? `${Math.max(2, (g.subtotal / totalTerfilter) * 100)}%` : "0%" }}
                      />
                    </div>
                  </header>
                  <ul className="divide-y divide-slate-100">
                    {g.items.map((p, i) => (
                      <li
                        key={p.id}
                        className={`group flex items-center gap-3 px-4 py-3 transition hover:bg-blue-50/40 ${editId === p.id ? "row-flash bg-amber-50" : i % 2 === 1 ? "bg-slate-50/50" : ""}`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800">{p.keterangan}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                            <ICalendar className="h-3 w-3" /> {formatDate(tglOf(p))}
                            <IClock className="ml-1 h-3 w-3" /> {formatDateTime(p.created_at).split(", ")[1] ?? ""}
                            {editId === p.id && (
                              <span className="ml-1 rounded bg-amber-100 px-1.5 py-px font-bold text-amber-700">sedang diedit</span>
                            )}
                          </p>
                        </div>
                        <span className="tabular shrink-0 font-display text-sm font-bold text-red-600">−{rupiah(p.jumlah)}</span>
                        <div className="flex shrink-0 gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                          <button onClick={() => mulaiEdit(p)} className="rounded-lg p-2 text-slate-400 transition hover:bg-amber-50 hover:text-amber-600 active:scale-90" title="Edit"><IPencil className="h-4 w-4" /></button>
                          <button onClick={() => setHapus(p)} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 active:scale-90" title="Hapus"><ITrash className="h-4 w-4" /></button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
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
