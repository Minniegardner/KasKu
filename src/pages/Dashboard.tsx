/** Dashboard: saldo, status minggu berjalan, daftar belum bayar, pengeluaran terakhir. */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { loadDemoData, useDB } from "../lib/db";
import { pemasukanPerMinggu, statistikMinggu, statusBayar, totalKas } from "../lib/payments";
import { formatDateTime, inisial, rupiah } from "../lib/format";
import type { Siswa } from "../lib/types";
import { Button, EmptyState, Progress, useCountUp, useToast } from "../components/ui";
import { PayModal } from "../components/PayModal";
import {
  IArrowR, ICircleCheck, ICoins, IPrinter, IReceipt, ITrendDown, ITrendUp, IUsers, IWallet,
} from "../components/icons";

export default function Dashboard() {
  const db = useDB();
  const navigate = useNavigate();
  const { push } = useToast();
  const [paySiswa, setPaySiswa] = useState<Siswa | null>(null);

  const { saldo, pemasukan, pengeluaran } = totalKas(db);
  const saldoAnim = useCountUp(saldo);
  const berjalan = db.minggu.find((m) => m.status === "berjalan");
  const stats = berjalan ? statistikMinggu(db, berjalan.id) : null;

  const siswaAktif = useMemo(() => db.siswa.filter((s) => s.status === "aktif"), [db.siswa]);

  const belumBayar = useMemo(() => {
    if (!berjalan) return [];
    return siswaAktif.filter((s) => statusBayar(db, s.id, berjalan.id).status === "belum");
  }, [db, siswaAktif, berjalan]);

  const pengTerakhir = useMemo(
    () => [...db.pengeluaran].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5),
    [db.pengeluaran]
  );

  // grafik mini pemasukan per minggu (maks 12 minggu terakhir yang ada datanya)
  const chart = useMemo(() => {
    const map = pemasukanPerMinggu(db);
    const elapsed = db.minggu.filter((m) => m.status !== "belum_mulai").sort((a, b) => a.nomor - b.nomor).slice(-12);
    const vals = elapsed.map((m) => ({ nomor: m.nomor, nilai: map.get(m.id) ?? 0, berjalan: m.status === "berjalan" }));
    const max = Math.max(1, ...vals.map((v) => v.nilai));
    return { vals, max };
  }, [db]);

  if (db.siswa.length === 0) {
    return (
      <div className="animate-fade-up">
        <EmptyState
          icon={<ICoins className="h-7 w-7" />}
          title="Buku kas masih kosong"
          desc="Tambahkan siswa untuk mulai mencatat pembayaran kas mingguan, atau muat data contoh untuk melihat cara kerja KasKu."
        >
          <Button onClick={() => navigate("/siswa", { state: { bukaTambah: true } })}>Tambah Siswa</Button>
          <Button
            variant="outline"
            onClick={() => {
              loadDemoData();
              push("success", "Data contoh dimuat — 12 siswa, 6 minggu berjalan.");
            }}
          >
            Muat Data Contoh
          </Button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Aksi cepat */}
      <div className="flex flex-wrap items-center gap-2 animate-fade-up">
        <Button onClick={() => navigate("/pembayaran")}><IWallet className="h-4 w-4" /> Input Pembayaran</Button>
        <Button variant="outline" onClick={() => navigate("/pengeluaran")}><IReceipt className="h-4 w-4" /> Catat Pengeluaran</Button>
        <Button variant="outline" onClick={() => navigate("/laporan")}><IPrinter className="h-4 w-4" /> Generate Laporan</Button>
        <Button variant="ghost" onClick={() => navigate("/siswa")}><IUsers className="h-4 w-4" /> Kelola Siswa</Button>
      </div>

      {/* Kartu saldo + minggu berjalan */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="ledger-lines relative overflow-hidden rounded-2xl bg-slate-900 p-6 text-white shadow-xl shadow-slate-900/20 animate-fade-up lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Saldo Kas Terkini</p>
              <p className="tabular mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">{rupiah(saldoAnim)}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="tabular inline-flex items-center gap-1.5 rounded-full bg-green-500/15 px-3 py-1 text-xs font-bold text-green-400">
                  <ITrendUp className="h-3.5 w-3.5" /> Pemasukan {rupiah(pemasukan)}
                </span>
                <span className="tabular inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-400">
                  <ITrendDown className="h-3.5 w-3.5" /> Pengeluaran {rupiah(pengeluaran)}
                </span>
              </div>
            </div>
            {/* grafik mini pemasukan per minggu */}
            <div className="w-full max-w-[280px]">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pemasukan / Minggu</p>
              <svg viewBox="0 0 260 74" className="w-full" role="img" aria-label="Grafik pemasukan per minggu">
                {chart.vals.map((v, i) => {
                  const bw = 260 / chart.vals.length;
                  const h = Math.max(3, (v.nilai / chart.max) * 58);
                  return (
                    <g key={v.nomor}>
                      <rect
                        x={i * bw + 3}
                        y={66 - h}
                        width={bw - 6}
                        height={h}
                        rx={3}
                        fill={v.berjalan ? "#3b82f6" : v.nilai > 0 ? "#1d4ed8" : "#334155"}
                        className="transition-all duration-500"
                      >
                        <title>{`Minggu ${v.nomor}: ${rupiah(v.nilai)}`}</title>
                      </rect>
                      <text x={i * bw + bw / 2} y={73} textAnchor="middle" fontSize="7" fill="#64748b" fontWeight="600">
                        {v.nomor}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          {berjalan && stats && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 animate-fade-up" style={{ animationDelay: "0.08s" }}>
              <div className="flex items-center justify-between">
                <p className="font-display text-sm font-bold text-blue-900">Minggu {berjalan.nomor} Berjalan</p>
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600 animate-pulse-dot" />
              </div>
              <p className="tabular mt-2 font-display text-2xl font-bold text-slate-900">
                {stats.lunas}<span className="text-base font-semibold text-slate-400">/{stats.total} sudah bayar</span>
              </p>
              <div className="mt-3">
                <Progress value={stats.lunas} max={stats.total} />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Terkumpul <span className="tabular font-bold text-slate-800">{rupiah(stats.terkumpul)}</span></span>
                <span>dari <span className="tabular">{rupiah(stats.target)}</span></span>
              </div>
            </div>
          )}
          <div className="grid flex-1 grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm animate-fade-up" style={{ animationDelay: "0.14s" }}>
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-green-100 text-green-600"><ITrendUp className="h-4 w-4" /></span>
              <p className="tabular mt-2 font-display text-lg font-bold text-slate-900">{rupiah(pemasukan)}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Total Masuk</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm animate-fade-up" style={{ animationDelay: "0.2s" }}>
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-red-100 text-red-600"><ITrendDown className="h-4 w-4" /></span>
              <p className="tabular mt-2 font-display text-lg font-bold text-slate-900">{rupiah(pengeluaran)}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Total Keluar</p>
            </div>
          </div>
        </section>
      </div>

      {/* Belum bayar + pengeluaran terakhir */}
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm animate-fade-up lg:col-span-3" style={{ animationDelay: "0.1s" }}>
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Belum Bayar {berjalan ? `— Minggu ${berjalan.nomor}` : ""}
              </h2>
              <p className="text-xs text-slate-500">{belumBayar.length} siswa aktif belum menyetor kas minggu ini</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/pembayaran")}>
              Buka Pembayaran <IArrowR className="h-3.5 w-3.5" />
            </Button>
          </header>
          {belumBayar.length === 0 ? (
            <div className="flex items-center gap-3 px-5 py-6">
              <ICircleCheck className="h-8 w-8 shrink-0 text-green-600" />
              <p className="text-sm font-medium text-slate-600">
                Hebat! Semua siswa aktif sudah membayar kas minggu ini{berjalan ? ` (minggu ${berjalan.nomor})` : ""}.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {belumBayar.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50/70">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-red-100 font-display text-xs font-bold text-red-700">
                    {inisial(s.nama)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">{s.nama}</p>
                    <p className="tabular text-xs text-slate-400">Kurang {rupiah(db.settings.kasMingguan)}</p>
                  </div>
                  <Button variant="successSoft" size="sm" onClick={() => setPaySiswa(s)}>
                    <IWallet className="h-3.5 w-3.5" /> Bayar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm animate-fade-up lg:col-span-2" style={{ animationDelay: "0.16s" }}>
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">Pengeluaran Terakhir</h2>
              <p className="text-xs text-slate-500">{db.pengeluaran.length} transaksi tercatat</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/pengeluaran")}>Lihat</Button>
          </header>
          {pengTerakhir.length === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-400">Belum ada pengeluaran tercatat.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pengTerakhir.map((p) => {
                const nomor = p.minggu_id ? db.minggu.find((m) => m.id === p.minggu_id)?.nomor : null;
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-700">{p.keterangan}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                        {nomor ? (
                          <span className="rounded bg-slate-100 px-1.5 py-px font-semibold text-slate-500">Mg {nomor}</span>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-px font-semibold text-slate-500">Umum</span>
                        )}
                        {formatDateTime(p.created_at)}
                      </p>
                    </div>
                    <span className="tabular shrink-0 text-sm font-bold text-red-600">−{rupiah(p.jumlah)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <PayModal siswa={paySiswa} open={paySiswa !== null} onClose={() => setPaySiswa(null)} />
    </div>
  );
}
