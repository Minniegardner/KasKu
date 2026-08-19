/** Laporan: pilih minggu / rentang, preview data, generate & download PDF. */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDB } from "../lib/db";
import { buildLaporan } from "../lib/report";
import { downloadLaporanPDF } from "../lib/pdf";
import { rupiah } from "../lib/format";
import { Button, EmptyState, Select, useToast } from "../components/ui";
import { IDownload, IPrinter, IReport, IUsers } from "../components/icons";

type Mode = "satu" | "rentang";

export default function LaporanPage() {
  const db = useDB();
  const { push } = useToast();
  const navigate = useNavigate();
  const berjalan = db.minggu.find((m) => m.status === "berjalan");

  const [mode, setMode] = useState<Mode>("rentang");
  const [satu, setSatu] = useState<number>(berjalan?.nomor ?? 1);
  const [dari, setDari] = useState<number>(1);
  const [sampai, setSampai] = useState<number>(berjalan?.nomor ?? 1);
  const [generating, setGenerating] = useState(false);

  const laporan = useMemo(() => {
    if (mode === "satu") return buildLaporan(db, satu, satu);
    return buildLaporan(db, dari, sampai);
  }, [db, mode, satu, dari, sampai]);

  const download = () => {
    setGenerating(true);
    window.setTimeout(() => {
      try {
        const nama = downloadLaporanPDF(laporan);
        push("success", `PDF berhasil diunduh: ${nama}`);
      } catch {
        push("error", "Gagal membuat PDF. Coba lagi.");
      } finally {
        setGenerating(false);
      }
    }, 400);
  };

  if (db.siswa.length === 0) {
    return (
      <EmptyState
        icon={<IUsers className="h-7 w-7" />}
        title="Belum ada data untuk dilaporkan"
        desc="Tambahkan siswa dan catat pembayaran terlebih dahulu, lalu kembali untuk membuat laporan PDF."
      >
        <Button onClick={() => navigate("/siswa")}>Kelola Data Siswa</Button>
      </EmptyState>
    );
  }

  const mingguOptions = db.minggu.map((m) => (
    <option key={m.id} value={m.nomor}>Minggu {m.nomor}{m.status === "berjalan" ? " (berjalan)" : ""}</option>
  ));

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      {/* Kontrol */}
      <div className="space-y-4 lg:col-span-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fade-up">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
            <IPrinter className="h-4 w-4 text-blue-600" /> Buat Laporan
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {([["satu", "Satu Minggu"], ["rentang", "Rentang"]] as [Mode, string][]).map(([m, label]) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-lg px-3 py-2 text-sm font-bold transition ${mode === m ? "bg-white text-blue-700 shadow" : "text-slate-500 hover:text-slate-700"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            {mode === "satu" ? (
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Pilih Minggu</span>
                <Select value={satu} onChange={(e) => setSatu(Number(e.target.value))}>{mingguOptions}</Select>
              </label>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Dari</span>
                  <Select value={dari} onChange={(e) => setDari(Number(e.target.value))}>{mingguOptions}</Select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Sampai</span>
                  <Select value={sampai} onChange={(e) => setSampai(Number(e.target.value))}>{mingguOptions}</Select>
                </label>
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Minggu ini", a: berjalan?.nomor ?? 1, b: berjalan?.nomor ?? 1 },
                { label: "Bulan pertama (1–4)", a: 1, b: 4 },
                { label: "Semua (1–52)", a: 1, b: 52 },
              ].map((p) => (
                <button
                  key={p.label}
                  onClick={() => { setMode("rentang"); setDari(p.a); setSampai(p.b); }}
                  className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <Button size="lg" className="mt-5 w-full" onClick={download} disabled={generating}>
            {generating ? (
              <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Membuat PDF...</>
            ) : (
              <><IDownload className="h-4 w-4" /> Generate & Download PDF</>
            )}
          </Button>
          <p className="mt-2 text-center text-[11px] text-slate-400">Format A4 formal — siap cetak atau kirim ke wali kelas.</p>
        </div>

        {/* Ringkasan cepat */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Saldo Awal", nilai: laporan.saldoAwal, cls: "text-slate-800" },
            { label: "Pemasukan", nilai: laporan.pemasukan, cls: "text-green-600" },
            { label: "Pengeluaran", nilai: laporan.pengeluaran, cls: "text-red-600" },
            { label: "Saldo Akhir", nilai: laporan.saldoAkhir, cls: "text-blue-700" },
          ].map((s, i) => (
            <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm animate-fade-up" style={{ animationDelay: `${0.06 + i * 0.05}s` }}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{s.label}</p>
              <p className={`tabular mt-1 font-display text-base font-bold ${s.cls}`}>{rupiah(s.nilai)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Preview dokumen */}
      <div className="lg:col-span-3">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm animate-fade-up" style={{ animationDelay: "0.08s" }}>
          {/* Kop */}
          <div className="ledger-lines bg-slate-900 px-6 py-5 text-white">
            <p className="font-display text-lg font-bold tracking-tight">LAPORAN KAS KELAS</p>
            <p className="text-sm text-slate-300">{laporan.namaKelas} — {laporan.sekolah}</p>
            <p className="mt-1 text-xs font-semibold text-blue-300">
              Periode: {laporan.periodeLabel}{laporan.periodeTanggal ? ` (${laporan.periodeTanggal})` : ""} • TA {laporan.tahunAjaran}
            </p>
          </div>

          <div className="max-h-[620px] space-y-6 overflow-y-auto p-6">
            {/* Status siswa */}
            <section>
              <h3 className="mb-2 flex items-center gap-2 border-l-4 border-blue-600 pl-2 font-display text-sm font-bold text-slate-900">
                Pembayaran per Siswa
                <span className="rounded-full bg-green-100 px-2 py-px text-[10px] font-bold text-green-700">{laporan.stats.lunas} lunas</span>
                <span className="rounded-full bg-amber-100 px-2 py-px text-[10px] font-bold text-amber-700">{laporan.stats.sebagian} sebagian</span>
                <span className="rounded-full bg-red-100 px-2 py-px text-[10px] font-bold text-red-700">{laporan.stats.belum} belum</span>
              </h3>
              <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
                <table className="w-full min-w-[480px] text-xs">
                  <thead className="bg-slate-800 text-left text-[10px] font-bold uppercase tracking-wider text-white">
                    <tr>
                      <th className="px-3 py-2">Nama</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Lunas</th>
                      <th className="px-3 py-2 text-right">Dibayar</th>
                      <th className="px-3 py-2 text-right">Kurang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {laporan.rows.map((r, i) => (
                      <tr key={r.nama} className={i % 2 === 1 ? "bg-slate-50" : "bg-white"}>
                        <td className="px-3 py-2 font-semibold text-slate-700">{r.nama}</td>
                        <td className="px-3 py-2">
                          <span className={`rounded-full px-2 py-px text-[10px] font-bold ${
                            r.status === "lunas" ? "bg-green-100 text-green-700" : r.status === "sebagian" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                          }`}>
                            {r.status === "lunas" ? "LUNAS" : r.status === "sebagian" ? "SEBAGIAN" : "BELUM"}
                          </span>
                        </td>
                        <td className="tabular px-3 py-2 text-slate-500">{r.lunasCount}/{r.totalMinggu} mg</td>
                        <td className="tabular px-3 py-2 text-right font-semibold text-slate-700">{rupiah(r.dibayar)}</td>
                        <td className="tabular px-3 py-2 text-right font-semibold text-red-600">{r.kurang > 0 ? rupiah(r.kurang) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Belum lunas */}
            {laporan.belum.length > 0 && (
              <section>
                <h3 className="mb-2 border-l-4 border-red-600 pl-2 font-display text-sm font-bold text-slate-900">
                  Masih Nunggak ({laporan.belum.length} siswa)
                </h3>
                <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
                  {laporan.belum.map((b) => (
                    <li key={b.nama} className="flex items-center justify-between bg-white px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-700">{b.nama}</span>
                      <span className="text-slate-400">Mg {b.minggu}</span>
                      <span className="tabular font-bold text-red-600">{rupiah(b.kurang)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Pengeluaran — semua kelompok tampil, sama persis dengan PDF */}
            <section>
              <h3 className="mb-2 border-l-4 border-slate-700 pl-2 font-display text-sm font-bold text-slate-900">
                Pengeluaran <span className="font-sans text-[10px] font-semibold text-slate-400">({[...laporan.pengeluaranList, ...laporan.pengeluaranUmumList, ...laporan.pengeluaranLuarList].length} transaksi)</span>
              </h3>
              {[
                { judul: "Periode Ini", items: laporan.pengeluaranList, subtotal: laporan.pengeluaranList.reduce((a, p) => a + p.jumlah, 0), tone: "bg-slate-700 text-white" },
                { judul: "Umum (tanpa minggu)", items: laporan.pengeluaranUmumList, subtotal: laporan.pengeluaranUmumTotal, tone: "bg-amber-100 text-amber-800" },
                { judul: "Di Luar Periode", items: laporan.pengeluaranLuarList, subtotal: laporan.pengeluaranLuarTotal, tone: "bg-slate-200 text-slate-600" },
              ].filter((g) => g.items.length > 0).map((g) => (
                <div key={g.judul} className="mb-2 overflow-hidden rounded-lg ring-1 ring-slate-200">
                  <div className={`flex items-center justify-between px-3 py-1.5 text-[11px] font-bold ${g.tone}`}>
                    <span>{g.judul} — {g.items.length} transaksi</span>
                    <span className="tabular">{rupiah(g.subtotal)}</span>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {g.items.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 bg-white px-3 py-2 text-xs">
                        <span className="min-w-0 flex-1 truncate font-medium text-slate-700">{p.keterangan}</span>
                        <span className="shrink-0 text-[10px] text-slate-400">{p.tanggal}</span>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-px font-bold text-slate-500">{p.mingguLabel}</span>
                        <span className="tabular shrink-0 font-bold text-red-600">−{rupiah(p.jumlah)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {[...laporan.pengeluaranList, ...laporan.pengeluaranUmumList, ...laporan.pengeluaranLuarList].length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-400">Belum ada pengeluaran yang tercatat.</p>
              )}
              <div className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-xs font-bold ring-1 ring-inset ring-red-100">
                <span className="text-red-700">Total Seluruh Pengeluaran</span>
                <span className="tabular text-red-700">{rupiah(laporan.pengeluaranGrandTotal)}</span>
              </div>
            </section>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-inset ring-slate-200">
              <span className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <IReport className="h-4 w-4 text-blue-600" /> Saldo akhir periode
              </span>
              <span className="tabular font-display text-lg font-bold text-blue-700">{rupiah(laporan.saldoAkhir)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
