/**
 * Modal "Catat Pembayaran" — dipakai di halaman Pembayaran, Dashboard, dan Siswa.
 * Mendukung: bayar beberapa minggu sekaligus, prioritas tunggakan,
 * pembayaran sebagian (nominal bebas), dan preview alokasi real-time.
 */
import { useEffect, useMemo, useState } from "react";
import type { Siswa, TargetMinggu } from "../lib/types";
import { useDB } from "../lib/db";
import { alokasikan, commitPembayaran, targetBelumLunas, tunggakanTotal } from "../lib/payments";
import { rupiah } from "../lib/format";
import { Button, Field, Input, Modal, useToast } from "./ui";
import { ICircleCheck, IInfo, IWallet } from "./icons";

export function PayModal({ siswa, open, onClose }: { siswa: Siswa | null; open: boolean; onClose: () => void }) {
  const db = useDB();
  const { push } = useToast();
  const kas = db.settings.kasMingguan;

  const targets: TargetMinggu[] = useMemo(
    () => (siswa ? targetBelumLunas(db, siswa.id) : []),
    [db, siswa]
  );
  const totalTunggakan = useMemo(() => (siswa ? tunggakanTotal(db, siswa.id) : 0), [db, siswa]);

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [amountStr, setAmountStr] = useState("");
  const [catatan, setCatatan] = useState("");

  // Setiap kali modal dibuka untuk siswa tertentu: pilih semua tunggakan, isi nominal otomatis.
  useEffect(() => {
    if (open && siswa) {
      const ids = new Set(targets.map((t) => t.minggu.id));
      setSelected(ids);
      setAmountStr(String(targets.reduce((a, t) => a + t.due, 0)));
      setCatatan("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, siswa?.id]);

  const selectedTargets = targets.filter((t) => selected.has(t.minggu.id));
  const totalTagihan = selectedTargets.reduce((a, t) => a + t.due, 0);
  const amount = Math.max(0, Math.round(Number(amountStr) || 0));
  const alokasi = useMemo(() => alokasikan(amount, selectedTargets, kas), [amount, selectedTargets, kas]);
  const terpakai = alokasi.reduce((a, x) => a + x.bayar, 0);
  const mingguTerpakai = alokasi.filter((a) => a.bayar > 0 || a.statusAkhir === "lunas").length;
  const kelebihan = amount - terpakai;

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const setQuick = (n: number) => setAmountStr(String(Math.min(n * kas, totalTagihan) || 0));

  const simpan = () => {
    if (!siswa) return;
    if (amount <= 0 || terpakai <= 0) {
      push("error", "Nominal pembayaran belum valid.");
      return;
    }
    commitPembayaran(siswa.id, alokasi, catatan);
    push("success", `Pembayaran ${rupiah(terpakai)} tercatat untuk ${siswa.nama} (${mingguTerpakai} minggu).`);
    onClose();
  };

  if (!siswa) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={<span className="flex items-center gap-2"><IWallet className="h-5 w-5 text-blue-600" /> Catat Pembayaran</span>}
      subtitle={`${siswa.nama} • Kas ${rupiah(kas)}/minggu`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button variant="success" onClick={simpan} disabled={terpakai <= 0}>
            <ICircleCheck className="h-4 w-4" /> Simpan {terpakai > 0 ? rupiah(terpakai) : ""}
          </Button>
        </>
      }
    >
      {targets.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center">
          <ICircleCheck className="mb-3 h-10 w-10 text-green-600" />
          <p className="font-display font-semibold text-slate-800">Semua sudah lunas!</p>
          <p className="mt-1 text-sm text-slate-500">{siswa.nama} tidak punya tunggakan di minggu berjalan maupun yang sudah lewat.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Ringkasan tunggakan */}
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 ring-1 ring-inset ring-slate-200">
            <span className="text-sm text-slate-600">Total tunggakan</span>
            <span className={`tabular font-display text-lg font-bold ${totalTunggakan > 0 ? "text-red-600" : "text-green-600"}`}>
              {rupiah(totalTunggakan)}
            </span>
          </div>

          {/* Pilih minggu */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pilih minggu yang dibayar <span className="normal-case font-normal text-slate-400">(tunggakan diprioritaskan)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {targets.map((t) => {
                const on = selected.has(t.minggu.id);
                return (
                  <button
                    key={t.minggu.id}
                    type="button"
                    onClick={() => toggle(t.minggu.id)}
                    className={`rounded-lg border px-3 py-2 text-left transition active:scale-95 ${
                      on
                        ? "border-blue-600 bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                        : "border-slate-300 bg-white text-slate-600 hover:border-blue-400 hover:bg-blue-50"
                    }`}
                  >
                    <span className="block font-display text-sm font-semibold leading-tight">Minggu {t.minggu.nomor}</span>
                    <span className={`tabular block text-[11px] ${on ? "text-blue-100" : "text-slate-400"}`}>
                      {t.due < kas ? `sisa ${rupiah(t.due)}` : rupiah(t.due)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nominal */}
          <Field label="Nominal dibayar" hint={`Tagihan minggu terpilih: ${rupiah(totalTagihan)}${amount < totalTagihan ? " — nominal kurang, minggu terakhir jadi sebagian" : ""}`}>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">Rp</span>
              <Input
                type="number"
                min={0}
                step={500}
                className="pl-10 tabular font-semibold"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0"
              />
            </div>
          </Field>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3].map((n) => (
              <Button key={n} type="button" variant="outline" size="sm" onClick={() => setQuick(n)}>
                {n} minggu • {rupiah(n * kas)}
              </Button>
            ))}
            <Button type="button" variant="dark" size="sm" onClick={() => setAmountStr(String(totalTunggakan))}>
              Lunasi semua tunggakan
            </Button>
          </div>

          {/* Preview alokasi */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Preview alokasi</p>
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg ring-1 ring-inset ring-slate-200">
              {alokasi.map((a) => (
                <li key={a.mingguId} className="flex items-center justify-between bg-white px-4 py-2.5 text-sm">
                  <span className="font-medium text-slate-700">Minggu {a.nomor}</span>
                  <span className="flex items-center gap-2">
                    {a.bayar > 0 && <span className="tabular text-slate-500">+{rupiah(a.bayar)}</span>}
                    {a.statusAkhir === "lunas" && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">Lunas</span>}
                    {a.statusAkhir === "sebagian" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">Sebagian • sisa {rupiah(a.sisaAkhir)}</span>}
                    {a.statusAkhir === "belum" && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-400">Tidak teralokasi</span>}
                  </span>
                </li>
              ))}
            </ul>
            {kelebihan > 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                <IInfo className="h-4 w-4" /> Nominal berlebih {rupiah(kelebihan)} tidak akan dicatat.
              </p>
            )}
          </div>

          <Field label="Catatan (opsional)">
            <Input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. bayar tunai ke bendahara" />
          </Field>
        </div>
      )}
    </Modal>
  );
}
