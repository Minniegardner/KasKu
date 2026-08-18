/** Data Siswa: CRUD, aktif/non-aktif, detail riwayat + heatmap 52 minggu. */
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { addSiswa, deleteSiswa, loadDemoData, updateSiswa, useDB } from "../lib/db";
import { rekapSiswa, statusBayar } from "../lib/payments";
import { formatDate, rupiah } from "../lib/format";
import type { Siswa } from "../lib/types";
import { Button, Confirm, EmptyState, Field, Input, Modal, Progress, Select, StatusBadge, useToast } from "../components/ui";
import { PayModal } from "../components/PayModal";
import { IEye, IPencil, IPlus, ITrash, IUsers, IWallet } from "../components/icons";

export default function SiswaPage() {
  const db = useDB();
  const { push } = useToast();
  const location = useLocation();

  const [modal, setModal] = useState<{ mode: "tambah" } | { mode: "edit"; siswa: Siswa } | null>(null);
  const [detail, setDetail] = useState<Siswa | null>(null);
  const [hapus, setHapus] = useState<Siswa | null>(null);
  const [paySiswa, setPaySiswa] = useState<Siswa | null>(null);
  const [showNonaktif, setShowNonaktif] = useState(true);

  useEffect(() => {
    if ((location.state as { bukaTambah?: boolean } | null)?.bukaTambah) {
      setModal({ mode: "tambah" });
      window.history.replaceState({}, "");
    }
  }, [location.state]);

  const terurut = useMemo(() => {
    const list = showNonaktif ? db.siswa : db.siswa.filter((s) => s.status === "aktif");
    return [...list].sort((a, b) => (a.status === b.status ? a.nama.localeCompare(b.nama) : a.status === "aktif" ? -1 : 1));
  }, [db.siswa, showNonaktif]);

  const countAktif = db.siswa.filter((s) => s.status === "aktif").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 animate-fade-up">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <span className="rounded-full bg-blue-600/10 px-3 py-1 font-bold text-blue-700">{countAktif} aktif</span>
          <span className="rounded-full bg-slate-200 px-3 py-1 font-bold text-slate-500">{db.siswa.length - countAktif} non-aktif</span>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex cursor-pointer select-none items-center gap-2 text-sm font-medium text-slate-600">
            <button
              role="switch"
              aria-checked={showNonaktif}
              onClick={() => setShowNonaktif((v) => !v)}
              className={`relative h-5 w-9 rounded-full transition ${showNonaktif ? "bg-blue-600" : "bg-slate-300"}`}
            >
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${showNonaktif ? "left-[18px]" : "left-0.5"}`} />
            </button>
            Tampilkan non-aktif
          </label>
          <Button onClick={() => setModal({ mode: "tambah" })}><IPlus className="h-4 w-4" /> Tambah Siswa</Button>
        </div>
      </div>

      {db.siswa.length === 0 ? (
        <EmptyState
          icon={<IUsers className="h-7 w-7" />}
          title="Belum ada siswa terdaftar"
          desc="Tambahkan siswa satu per satu, atau muat data contoh untuk mencoba semua fitur KasKu."
        >
          <Button onClick={() => setModal({ mode: "tambah" })}><IPlus className="h-4 w-4" /> Tambah Siswa</Button>
          <Button variant="outline" onClick={() => { loadDemoData(); push("success", "Data contoh dimuat."); }}>Muat Data Contoh</Button>
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm animate-fade-up" style={{ animationDelay: "0.06s" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">No</th>
                  <th className="px-4 py-3">Nama Siswa</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 w-52">Progres Lunas</th>
                  <th className="px-4 py-3 text-right">Tunggakan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {terurut.map((s, i) => {
                  const rekap = rekapSiswa(db, s.id);
                  const nonaktif = s.status === "nonaktif";
                  return (
                    <tr key={s.id} className={`border-b border-slate-100 transition hover:bg-blue-50/40 ${i % 2 === 1 ? "bg-slate-50/60" : ""} ${nonaktif ? "opacity-55" : ""}`}>
                      <td className="px-5 py-3 text-slate-400 tabular">{i + 1}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {s.nama}
                        {nonaktif && <span className="ml-2 rounded bg-slate-200 px-1.5 py-px text-[10px] font-bold uppercase text-slate-500">Non-aktif</span>}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => {
                            updateSiswa(s.id, { status: nonaktif ? "aktif" : "nonaktif" });
                            push("info", `${s.nama} dijadikan ${nonaktif ? "aktif" : "non-aktif"}.`);
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset transition ${
                            nonaktif ? "bg-slate-100 text-slate-500 ring-slate-300 hover:bg-slate-200" : "bg-green-100 text-green-700 ring-green-200 hover:bg-green-200"
                          }`}
                          title="Klik untuk mengubah status"
                        >
                          {nonaktif ? "Non-aktif" : "Aktif"}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1"><Progress value={rekap.lunas} max={rekap.elapsed || 1} tone={rekap.tunggakan > 0 ? "red" : "green"} /></div>
                          <span className="tabular w-12 text-right text-xs font-semibold text-slate-500">{rekap.lunas}/{rekap.elapsed}</span>
                        </div>
                      </td>
                      <td className={`tabular px-4 py-3 text-right font-bold ${rekap.tunggakan > 0 ? "text-red-600" : "text-green-600"}`}>
                        {rekap.tunggakan > 0 ? rupiah(rekap.tunggakan) : "Lunas"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setDetail(s)} className="rounded-lg p-2 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600" title="Detail & riwayat"><IEye className="h-4 w-4" /></button>
                          {!nonaktif && (
                            <button onClick={() => setPaySiswa(s)} className="rounded-lg p-2 text-slate-400 transition hover:bg-green-50 hover:text-green-600" title="Catat pembayaran"><IWallet className="h-4 w-4" /></button>
                          )}
                          <button onClick={() => setModal({ mode: "edit", siswa: s })} className="rounded-lg p-2 text-slate-400 transition hover:bg-amber-50 hover:text-amber-600" title="Edit"><IPencil className="h-4 w-4" /></button>
                          <button onClick={() => setHapus(s)} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600" title="Hapus"><ITrash className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal tambah / edit */}
      <SiswaForm
        key={modal ? (modal.mode === "edit" ? modal.siswa.id : "baru") : "tutup"}
        modal={modal}
        onClose={() => setModal(null)}
      />

      {/* Detail siswa */}
      <DetailSiswa siswa={detail} onClose={() => setDetail(null)} onBayar={(s) => { setDetail(null); setPaySiswa(s); }} />

      <Confirm
        open={hapus !== null}
        title="Hapus siswa?"
        message={<>Siswa <b>{hapus?.nama}</b> beserta seluruh riwayat pembayarannya akan dihapus permanen. Jika hanya istirahat sementara, lebih baik jadikan <b>non-aktif</b>.</>}
        confirmLabel="Hapus Permanen"
        onConfirm={() => {
          if (hapus) {
            deleteSiswa(hapus.id);
            push("success", `${hapus.nama} dihapus dari daftar.`);
          }
        }}
        onClose={() => setHapus(null)}
      />

      <PayModal siswa={paySiswa} open={paySiswa !== null} onClose={() => setPaySiswa(null)} />
    </div>
  );
}

/* ------------------------------ form tambah/edit --------------------------- */

function SiswaForm({ modal, onClose }: { modal: { mode: "tambah" } | { mode: "edit"; siswa: Siswa } | null; onClose: () => void }) {
  const db = useDB();
  const { push } = useToast();
  const [nama, setNama] = useState(modal?.mode === "edit" ? modal.siswa.nama : "");
  const [status, setStatus] = useState<"aktif" | "nonaktif">(modal?.mode === "edit" ? modal.siswa.status : "aktif");
  const [err, setErr] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const bersih = nama.trim();
    if (bersih.length < 2) return setErr("Nama minimal 2 karakter.");
    const duplikat = db.siswa.some((s) => s.nama.toLowerCase() === bersih.toLowerCase() && (modal?.mode !== "edit" || s.id !== modal.siswa.id));
    if (duplikat) return setErr("Nama tersebut sudah ada di daftar.");
    if (modal?.mode === "edit") {
      updateSiswa(modal.siswa.id, { nama: bersih, status });
      push("success", `Data ${bersih} diperbarui.`);
    } else {
      addSiswa(bersih);
      push("success", `${bersih} ditambahkan ke daftar siswa.`);
    }
    onClose();
  };

  return (
    <Modal
      open={modal !== null}
      onClose={onClose}
      title={modal?.mode === "edit" ? "Edit Siswa" : "Tambah Siswa"}
      subtitle={modal?.mode === "edit" ? `Perbarui data ${modal.siswa.nama}` : "Daftarkan siswa baru ke buku kas"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button type="submit" form="form-siswa">{modal?.mode === "edit" ? "Simpan Perubahan" : "Tambahkan"}</Button>
        </>
      }
    >
      <form id="form-siswa" onSubmit={submit} className="space-y-4">
        <Field label="Nama Lengkap" error={err}>
          <Input value={nama} onChange={(e) => { setNama(e.target.value); setErr(""); }} placeholder="mis. Andi Saputra" autoFocus />
        </Field>
        <Field label="Status" hint="Siswa non-aktif tetap menyimpan riwayat, tapi tidak ditagih kas mingguan.">
          <Select value={status} onChange={(e) => setStatus(e.target.value as "aktif" | "nonaktif")}>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Non-aktif</option>
          </Select>
        </Field>
      </form>
    </Modal>
  );
}

/* --------------------------------- detail ---------------------------------- */

function DetailSiswa({ siswa, onClose, onBayar }: { siswa: Siswa | null; onClose: () => void; onBayar: (s: Siswa) => void }) {
  const db = useDB();
  const rekap = siswa ? rekapSiswa(db, siswa.id) : null;
  const riwayat = siswa
    ? db.pembayaran
        .filter((p) => p.siswa_id === siswa.id)
        .map((p) => ({ ...p, nomor: db.minggu.find((m) => m.id === p.minggu_id)?.nomor ?? 0 }))
        .sort((a, b) => a.nomor - b.nomor)
    : [];

  if (!siswa || !rekap) return null;

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={siswa.nama}
      subtitle={`Terdaftar ${formatDate(siswa.created_at.slice(0, 10))} • ${siswa.status === "aktif" ? "Aktif" : "Non-aktif"}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Tutup</Button>
          {siswa.status === "aktif" && (
            <Button onClick={() => onBayar(siswa)}><IWallet className="h-4 w-4" /> Catat Pembayaran</Button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-green-50 p-3 text-center ring-1 ring-inset ring-green-100">
            <p className="tabular font-display text-lg font-bold text-green-700">{rupiah(rekap.dibayar)}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-green-600/70">Total Dibayar</p>
          </div>
          <div className={`rounded-xl p-3 text-center ring-1 ring-inset ${rekap.tunggakan > 0 ? "bg-red-50 ring-red-100" : "bg-slate-50 ring-slate-200"}`}>
            <p className={`tabular font-display text-lg font-bold ${rekap.tunggakan > 0 ? "text-red-600" : "text-slate-500"}`}>
              {rekap.tunggakan > 0 ? rupiah(rekap.tunggakan) : "—"}
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Tunggakan</p>
          </div>
          <div className="rounded-xl bg-blue-50 p-3 text-center ring-1 ring-inset ring-blue-100">
            <p className="tabular font-display text-lg font-bold text-blue-700">{rekap.lunas}/{rekap.elapsed}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-600/70">Minggu Lunas</p>
          </div>
        </div>

        {/* Heatmap 52 minggu */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Peta 52 Minggu</p>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-green-500" /> Lunas</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Sebagian</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-red-400" /> Nunggak</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-slate-200" /> Belum mulai</span>
            </div>
          </div>
          <div className="grid grid-cols-13 gap-1.5 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
            {db.minggu.map((m) => {
              const st = statusBayar(db, siswa.id, m.id);
              const elapsed = m.status !== "belum_mulai";
              const cls =
                st.status === "lunas" ? "bg-green-500" :
                st.status === "sebagian" ? "bg-amber-400" :
                elapsed ? "bg-red-400" : "bg-slate-200";
              const label =
                st.status === "lunas" ? `Lunas (${rupiah(st.jumlah)})` :
                st.status === "sebagian" ? `Sebagian — sisa ${rupiah(st.sisa)}` :
                elapsed ? `Belum bayar (${rupiah(st.sisa)})` : "Belum mulai";
              return (
                <div
                  key={m.id}
                  title={`Minggu ${m.nomor}: ${label}`}
                  className={`aspect-square rounded-[5px] transition hover:scale-110 ${cls} ${m.status === "berjalan" ? "ring-2 ring-blue-600 ring-offset-1 ring-offset-slate-50" : ""}`}
                />
              );
            })}
          </div>
        </div>

        {/* Riwayat */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Riwayat Pembayaran ({riwayat.length})</p>
          {riwayat.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400">
              Belum ada pembayaran tercatat.
            </p>
          ) : (
            <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl ring-1 ring-inset ring-slate-200">
              {riwayat.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 bg-white px-4 py-2.5 text-sm">
                  <span className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-px text-[11px] font-bold text-slate-500">Mg {r.nomor}</span>
                    <span className="text-slate-600">{r.catatan || "—"}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="tabular font-semibold text-slate-800">{rupiah(r.jumlah)}</span>
                    <StatusBadge status={r.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
