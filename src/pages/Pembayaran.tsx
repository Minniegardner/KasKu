/**
 * Pembayaran: navigasi 52 minggu (bisa mundur ke minggu lama), ceklis cepat,
 * filter status, bulk "lunaskan semua", dan edit nominal per siswa.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { setMingguBerjalan, useDB } from "../lib/db";
import {
  bulkLunas, getRecord, statistikMinggu, statusBayar, toggleLunas, updatePembayaran, hapusPembayaran, tunggakanTotal,
} from "../lib/payments";
import { formatDate, rupiah } from "../lib/format";
import type { Pembayaran, Siswa, StatusBayar } from "../lib/types";
import { Button, Confirm, EmptyState, Field, Input, Modal, Progress, Select, StatusBadge, useToast, MingguBadge } from "../components/ui";
import { PayModal } from "../components/PayModal";
import {
  ICalendar, ICheck, IChevronD, IChevronL, IChevronR, ICircleCheck, IPencil, IPlus, ITrash, IUsers, IWallet,
} from "../components/icons";

type Filter = "semua" | StatusBayar;

export default function PembayaranPage() {
  const db = useDB();
  const { push } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const berjalan = db.minggu.find((m) => m.status === "berjalan");
  const initial = (location.state as { mingguId?: number } | null)?.mingguId ?? berjalan?.id ?? 1;
  const [mingguId, setMingguId] = useState(initial);
  const [filter, setFilter] = useState<Filter>("semua");
  const [showNonaktif, setShowNonaktif] = useState(false);
  const [paySiswa, setPaySiswa] = useState<Siswa | null>(null);
  const [edit, setEdit] = useState<{ rec: Pembayaran; siswa: Siswa } | null>(null);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [confirmBatal, setConfirmBatal] = useState<{ siswa: Siswa; rec: Pembayaran } | null>(null);
  const [flashId, setFlashId] = useState<number | null>(null);
  const flashTimer = useRef<number | null>(null);

  const minggu = db.minggu.find((m) => m.id === mingguId) ?? db.minggu[0];
  useEffect(() => {
    document.getElementById(`mgcell-${mingguId}`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [mingguId]);

  const flash = (id: number) => {
    setFlashId(id);
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashId(null), 1300);
  };

  const stats = statistikMinggu(db, minggu.id);

  const rows = useMemo(() => {
    let list = showNonaktif ? db.siswa : db.siswa.filter((s) => s.status === "aktif");
    list = [...list].sort((a, b) => (a.status === b.status ? a.nama.localeCompare(b.nama) : a.status === "aktif" ? -1 : 1));
    return list.map((s) => ({ siswa: s, st: statusBayar(db, s.id, minggu.id), tunggakan: tunggakanTotal(db, s.id) }));
  }, [db, minggu.id, showNonaktif]);

  const counts = useMemo(() => {
    const aktif = rows.filter((r) => r.siswa.status === "aktif");
    return {
      semua: aktif.length,
      lunas: aktif.filter((r) => r.st.status === "lunas").length,
      sebagian: aktif.filter((r) => r.st.status === "sebagian").length,
      belum: aktif.filter((r) => r.st.status === "belum").length,
    };
  }, [rows]);

  const visible = rows.filter((r) => filter === "semua" || r.st.status === filter);

  const quickToggle = (siswa: Siswa, st: StatusBayar) => {
    const rec = getRecord(db, siswa.id, minggu.id);
    if (st === "lunas" && rec) {
      setConfirmBatal({ siswa, rec }); // batalkan → butuh konfirmasi
      return;
    }
    toggleLunas(siswa.id, minggu.id, true);
    flash(siswa.id);
    push("success", `${siswa.nama} ditandai lunas untuk minggu ${minggu.nomor}.`);
  };

  if (db.siswa.length === 0) {
    return (
      <EmptyState
        icon={<IUsers className="h-7 w-7" />}
        title="Belum ada siswa untuk ditagih"
        desc="Tambahkan siswa terlebih dahulu, lalu kembali ke halaman ini untuk mencatat pembayaran kas mingguan."
      >
        <Button onClick={() => navigate("/siswa", { state: { bukaTambah: true } })}><IPlus className="h-4 w-4" /> Tambah Siswa</Button>
      </EmptyState>
    );
  }

  return (
    <div className="space-y-5">
      {/* Strip 52 minggu */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm animate-fade-up">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <ICalendar className="h-4 w-4 text-blue-600" /> Kalender 52 Minggu
          </p>
          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-800" /> Selesai</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-600" /> Berjalan</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-300" /> Belum</span>
          </div>
        </div>
        <div className="strip-scroll flex gap-1.5 overflow-x-auto pb-1">
          {db.minggu.map((m) => {
            const active = m.id === mingguId;
            const cls =
              m.status === "berjalan" ? "bg-blue-600 text-white shadow-md shadow-blue-600/30" :
              m.status === "selesai" ? "bg-slate-800 text-white hover:bg-slate-700" :
              "bg-slate-100 text-slate-500 hover:bg-slate-200";
            return (
              <button
                key={m.id}
                id={`mgcell-${m.id}`}
                onClick={() => setMingguId(m.id)}
                className={`flex h-10 w-9 flex-none items-center justify-center rounded-lg font-display text-xs font-bold transition active:scale-90 ${cls} ${active ? "ring-2 ring-blue-600 ring-offset-2" : ""}`}
                title={`Minggu ${m.nomor}${m.mulai ? ` — ${formatDate(m.mulai)}` : ""} (${m.status.replace("_", " ")})`}
              >
                {m.nomor}
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigasi & aksi minggu */}
      <div className="flex flex-wrap items-center gap-2 animate-fade-up" style={{ animationDelay: "0.05s" }}>
        <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
          <button
            onClick={() => setMingguId(db.minggu[Math.max(0, minggu.nomor - 2)].id)}
            disabled={minggu.nomor === 1}
            className="p-2.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30"
            aria-label="Minggu sebelumnya"
          >
            <IChevronL className="h-4 w-4" />
          </button>
          <div className="relative">
            <select
              value={mingguId}
              onChange={(e) => setMingguId(Number(e.target.value))}
              className="appearance-none border-x border-slate-200 bg-white py-2.5 pl-3 pr-8 font-display text-sm font-bold text-slate-800 outline-none"
              aria-label="Pilih minggu"
            >
              {db.minggu.map((m) => (
                <option key={m.id} value={m.id}>
                  Minggu {m.nomor}{m.mulai ? ` — ${formatDate(m.mulai)}` : ""}
                </option>
              ))}
            </select>
            <IChevronD className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
          <button
            onClick={() => setMingguId(db.minggu[Math.min(51, minggu.nomor)].id)}
            disabled={minggu.nomor === 52}
            className="p-2.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30"
            aria-label="Minggu berikutnya"
          >
            <IChevronR className="h-4 w-4" />
          </button>
        </div>

        <MingguBadge status={minggu.status} />
        {minggu.mulai && <span className="text-xs font-medium text-slate-400">{formatDate(minggu.mulai)} — {formatDate(minggu.selesai)}</span>}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {minggu.status === "berjalan" ? (
            minggu.nomor < 52 && (
              <Button
                variant="dark" size="sm"
                onClick={() => { setMingguBerjalan(minggu.nomor + 1); push("info", `Minggu ${minggu.nomor} diselesaikan. Sekarang minggu ${minggu.nomor + 1}.`); setMingguId(db.minggu[minggu.nomor].id); }}
              >
                <ICheck className="h-3.5 w-3.5" /> Selesaikan & Lanjut ke Mg {minggu.nomor + 1}
              </Button>
            )
          ) : (
            <Button
              variant="outline" size="sm"
              onClick={() => { setMingguBerjalan(minggu.nomor); push("info", `Minggu ${minggu.nomor} dijadikan minggu berjalan.`); }}
            >
              Jadikan Minggu Berjalan
            </Button>
          )}
          <Button variant="successSoft" size="sm" onClick={() => setConfirmBulk(true)} disabled={counts.belum + counts.sebagian === 0}>
            <ICircleCheck className="h-3.5 w-3.5" /> Lunaskan Semua yang Belum
          </Button>
        </div>
      </div>

      {/* Progres minggu + filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm animate-fade-up" style={{ animationDelay: "0.08s" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-[220px] flex-1">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-500">Minggu {minggu.nomor}: <span className="text-slate-800">{stats.lunas} lunas</span> • {stats.sebagian} sebagian • {stats.belum} belum</span>
              <span className="tabular text-slate-500">{rupiah(stats.terkumpul)} / {rupiah(stats.target)}</span>
            </div>
            <Progress value={stats.lunas} max={stats.total || 1} tone={stats.belum === 0 ? "green" : "blue"} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {([["semua", "Semua"], ["lunas", "Lunas"], ["sebagian", "Sebagian"], ["belum", "Belum"]] as [Filter, string][]).map(([f, label]) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                  filter === f ? "bg-slate-900 text-white shadow" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
              >
                {label} <span className={filter === f ? "text-slate-300" : "text-slate-400"}>{counts[f]}</span>
              </button>
            ))}
            <label className="ml-2 flex cursor-pointer select-none items-center gap-1.5 text-xs font-semibold text-slate-500">
              <input type="checkbox" checked={showNonaktif} onChange={(e) => setShowNonaktif(e.target.checked)} className="h-3.5 w-3.5 accent-blue-600" />
              Non-aktif
            </label>
          </div>
        </div>
      </div>

      {/* Tabel siswa */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm animate-fade-up" style={{ animationDelay: "0.11s" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 text-center">Bayar</th>
                <th className="px-3 py-3">No</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3">Status Minggu {minggu.nomor}</th>
                <th className="px-4 py-3 text-right">Dibayar</th>
                <th className="px-4 py-3 text-right">Sisa</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-400">Tidak ada siswa pada filter ini.</td></tr>
              )}
              {visible.map((r, i) => {
                const nonaktif = r.siswa.status === "nonaktif";
                return (
                  <tr
                    key={r.siswa.id}
                    className={`border-b border-slate-100 transition hover:bg-blue-50/40 ${i % 2 === 1 ? "bg-slate-50/60" : ""} ${nonaktif ? "opacity-50" : ""} ${flashId === r.siswa.id ? "row-flash" : ""}`}
                  >
                    <td className="px-5 py-3 text-center">
                      <button
                        role="switch"
                        aria-checked={r.st.status === "lunas"}
                        disabled={nonaktif}
                        onClick={() => quickToggle(r.siswa, r.st.status)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:cursor-not-allowed ${
                          r.st.status === "lunas" ? "bg-green-600" : "bg-slate-300 hover:bg-slate-400"
                        }`}
                        title={r.st.status === "lunas" ? "Klik untuk membatalkan status lunas" : "Tandai lunas"}
                      >
                        <span className={`inline-flex h-5 w-5 transform items-center justify-center rounded-full bg-white shadow transition-transform ${r.st.status === "lunas" ? "translate-x-[22px]" : "translate-x-0.5"}`}>
                          {r.st.status === "lunas" && <ICheck className="h-3 w-3 text-green-600" />}
                        </span>
                      </button>
                    </td>
                    <td className="tabular px-3 py-3 text-slate-400">{i + 1}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-800">{r.siswa.nama}</span>
                      {nonaktif && <span className="ml-2 rounded bg-slate-200 px-1.5 py-px text-[10px] font-bold uppercase text-slate-500">Non-aktif</span>}
                      {r.tunggakan > 0 && !nonaktif && (
                        <span className="tabular ml-2 rounded-full bg-red-50 px-2 py-px text-[11px] font-bold text-red-600 ring-1 ring-inset ring-red-200" title="Total tunggakan semua minggu">
                          Tunggakan {rupiah(r.tunggakan)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={r.st.status} /></td>
                    <td className="tabular px-4 py-3 text-right font-semibold text-slate-800">{r.st.jumlah > 0 ? rupiah(r.st.jumlah) : "—"}</td>
                    <td className="tabular px-4 py-3 text-right font-semibold">{r.st.status === "belum" ? <span className="text-red-500">{rupiah(r.st.sisa)}</span> : r.st.status === "sebagian" ? <span className="text-amber-600">{rupiah(r.st.sisa)}</span> : <span className="text-slate-300">0</span>}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {!nonaktif && (
                          <button onClick={() => setPaySiswa(r.siswa)} className="rounded-lg p-2 text-slate-400 transition hover:bg-green-50 hover:text-green-600" title="Bayar beberapa minggu">
                            <IWallet className="h-4 w-4" />
                          </button>
                        )}
                        {getRecord(db, r.siswa.id, minggu.id) && (
                          <button
                            onClick={() => setEdit({ rec: getRecord(db, r.siswa.id, minggu.id)!, siswa: r.siswa })}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-amber-50 hover:text-amber-600"
                            title="Edit pembayaran minggu ini"
                          >
                            <IPencil className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-[11px] text-slate-400">
          Perubahan tersimpan otomatis • Gunakan ikon dompet untuk membayar beberapa minggu sekaligus (tunggakan diprioritaskan).
        </p>
      </div>

      <PayModal siswa={paySiswa} open={paySiswa !== null} onClose={() => setPaySiswa(null)} />
      <EditModal edit={edit} onClose={() => setEdit(null)} nomor={minggu.nomor} />

      <Confirm
        open={confirmBulk}
        title="Lunaskan semua?"
        message={<>Semua siswa aktif yang <b>belum / sebagian</b> di Minggu {minggu.nomor} ({counts.belum + counts.sebagian} siswa) akan ditandai lunas sebesar {rupiah(db.settings.kasMingguan)}. Sebagian yang sudah bayar akan digenapkan.</>}
        confirmLabel="Ya, Lunaskan Semua"
        onConfirm={() => {
          const n = bulkLunas(minggu.id);
          push("success", `${n} siswa ditandai lunas untuk minggu ${minggu.nomor}.`);
        }}
        onClose={() => setConfirmBulk(false)}
      />

      <Confirm
        open={confirmBatal !== null}
        title="Batalkan pembayaran?"
        message={<>Pembayaran <b>{confirmBatal?.siswa.nama}</b> sebesar <b>{rupiah(confirmBatal?.rec.jumlah ?? 0)}</b> di Minggu {minggu.nomor} akan dihapus dan statusnya kembali <b>Belum</b>.</>}
        confirmLabel="Batalkan Pembayaran"
        onConfirm={() => {
          if (confirmBatal) {
            toggleLunas(confirmBatal.siswa.id, minggu.id, false);
            flash(confirmBatal.siswa.id);
            push("info", `Pembayaran ${confirmBatal.siswa.nama} dibatalkan.`);
          }
        }}
        onClose={() => setConfirmBatal(null)}
      />
    </div>
  );
}

/* --------------------------- modal edit pembayaran ------------------------- */

function EditModal({ edit, onClose, nomor }: { edit: { rec: Pembayaran; siswa: Siswa } | null; onClose: () => void; nomor: number }) {
  const db = useDB();
  const { push } = useToast();
  const [jumlah, setJumlah] = useState("");
  const [catatan, setCatatan] = useState("");
  const [confirmHapus, setConfirmHapus] = useState(false);
  const kas = db.settings.kasMingguan;

  useEffect(() => {
    if (edit) {
      setJumlah(String(edit.rec.jumlah));
      setCatatan(edit.rec.catatan);
    }
  }, [edit]);

  if (!edit) return null;
  const j = Math.max(0, Math.round(Number(jumlah) || 0));
  const status: StatusBayar = j <= 0 ? "belum" : j >= kas ? "lunas" : "sebagian";

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Edit Pembayaran"
        subtitle={`${edit.siswa.nama} • Minggu ${nomor} • Kas ${rupiah(kas)}/minggu`}
        footer={
          <>
            <Button variant="dangerSoft" onClick={() => setConfirmHapus(true)} className="mr-auto">
              <ITrash className="h-4 w-4" /> Hapus
            </Button>
            <Button variant="outline" onClick={onClose}>Batal</Button>
            <Button
              onClick={() => {
                updatePembayaran(edit.rec.id, j, catatan);
                push("success", j === 0 ? `Pembayaran ${edit.siswa.nama} dihapus.` : `Pembayaran ${edit.siswa.nama} diperbarui (${rupiah(j)}).`);
                onClose();
              }}
            >
              Simpan Perubahan
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Nominal Dibayar" hint={`Kas per minggu: ${rupiah(kas)}. Kosongkan / isi 0 untuk menghapus pembayaran.`}>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">Rp</span>
              <Input type="number" min={0} step={500} value={jumlah} onChange={(e) => setJumlah(e.target.value)} className="pl-10 tabular font-semibold" autoFocus />
            </div>
          </Field>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 ring-1 ring-inset ring-slate-200">
            <span className="text-sm text-slate-600">Status setelah disimpan</span>
            <StatusBadge status={status} />
          </div>
          {status === "sebagian" && (
            <p className="tabular rounded-lg bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
              Sisa yang harus dibayar: {rupiah(kas - j)}
            </p>
          )}
          <Field label="Catatan (opsional)">
            <Input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. cicilan kedua" />
          </Field>
        </div>
      </Modal>

      <Confirm
        open={confirmHapus}
        title="Hapus pembayaran?"
        message={<>Pembayaran <b>{edit.siswa.nama}</b> di Minggu {nomor} ({rupiah(edit.rec.jumlah)}) akan dihapus. Status minggu kembali <b>Belum</b>.</>}
        confirmLabel="Hapus Pembayaran"
        onConfirm={() => {
          hapusPembayaran(edit.rec.id);
          push("info", `Pembayaran ${edit.siswa.nama} minggu ${nomor} dihapus.`);
          setConfirmHapus(false);
          onClose();
        }}
        onClose={() => setConfirmHapus(false)}
      />
    </>
  );
}
