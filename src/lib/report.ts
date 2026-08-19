/**
 * Penyusun data laporan (dipakai bersama oleh preview halaman /laporan
 * dan generator PDF) untuk satu minggu atau rentang minggu.
 */
import type { DB, StatusBayar } from "./types";
import { statusBayar, totalKas } from "./payments";
import { formatDate } from "./format";

export interface BarisLaporan {
  nama: string;
  status: StatusBayar;
  lunasCount: number;
  totalMinggu: number;
  dibayar: number;
  kurang: number;
  mingguLunas: string;
  mingguKurang: string;
}

export interface ItemBelum {
  nama: string;
  minggu: string;
  kurang: number;
}

export type KelompokPengeluaran = "periode" | "umum" | "luar";

export interface ItemPengeluaran {
  id: number;
  tanggal: string;
  mingguLabel: string;
  keterangan: string;
  jumlah: number;
  kelompok: KelompokPengeluaran;
}

export interface Laporan {
  dari: number;
  sampai: number;
  periodeLabel: string;
  periodeTanggal: string;
  saldoAwal: number;
  pemasukan: number;
  pengeluaran: number;
  saldoAkhir: number;
  saldoGlobal: number;
  rows: BarisLaporan[];
  belum: ItemBelum[];
  pengeluaranList: ItemPengeluaran[];
  pengeluaranUmumList: ItemPengeluaran[];
  pengeluaranLuarList: ItemPengeluaran[];
  pengeluaranUmumTotal: number;
  pengeluaranLuarTotal: number;
  pengeluaranGrandTotal: number;
  stats: { aktif: number; lunas: number; sebagian: number; belum: number };
  namaKelas: string;
  sekolah: string;
  tahunAjaran: string;
  kasMingguan: number;
  dicetak: string;
}

export function buildLaporan(db: DB, dariIn: number, sampaiIn: number): Laporan {
  const dari = Math.max(1, Math.min(dariIn, sampaiIn));
  const sampai = Math.min(52, Math.max(dariIn, sampaiIn));

  const nomorMinggu = new Map(db.minggu.map((m) => [m.id, m.nomor]));
  const inRange = (mingguId: number) => {
    const n = nomorMinggu.get(mingguId);
    return n !== undefined && n >= dari && n <= sampai;
  };
  const beforeRange = (mingguId: number) => {
    const n = nomorMinggu.get(mingguId);
    return n !== undefined && n < dari;
  };

  const pemasukanRange = db.pembayaran.filter((p) => inRange(p.minggu_id)).reduce((a, p) => a + p.jumlah, 0);
  const pemasukanBefore = db.pembayaran.filter((p) => beforeRange(p.minggu_id)).reduce((a, p) => a + p.jumlah, 0);

  const labelUntuk = (mingguId: number | null): string => {
    if (mingguId === null) return "Umum";
    const n = nomorMinggu.get(mingguId);
    return n ? `Minggu ${n}` : "—";
  };

  const tglTransaksi = (p: DB["pengeluaran"][number]): string => p.tanggal ?? p.created_at.slice(0, 10);

  // jendela tanggal periode (untuk menghitung pengeluaran umum yang masuk periode)
  const mAwalR = db.minggu.find((m) => m.nomor === dari);
  const mAkhirR = db.minggu.find((m) => m.nomor === sampai);
  const jendela: [string, string] | null =
    mAwalR?.mulai && mAkhirR?.selesai ? [mAwalR.mulai, mAkhirR.selesai] : null;

  const sortir = (a: DB["pengeluaran"][number], b: DB["pengeluaran"][number]) =>
    tglTransaksi(a).localeCompare(tglTransaksi(b)) || a.id - b.id;

  const pengeluaranList: ItemPengeluaran[] = db.pengeluaran
    .filter((p) => p.minggu_id !== null && inRange(p.minggu_id))
    .sort(sortir)
    .map((p) => ({ id: p.id, tanggal: formatDate(tglTransaksi(p)), mingguLabel: labelUntuk(p.minggu_id), keterangan: p.keterangan, jumlah: p.jumlah, kelompok: "periode" }));

  const pengeluaranUmumList: ItemPengeluaran[] = db.pengeluaran
    .filter((p) => p.minggu_id === null)
    .sort(sortir)
    .map((p) => ({ id: p.id, tanggal: formatDate(tglTransaksi(p)), mingguLabel: "Umum", keterangan: p.keterangan, jumlah: p.jumlah, kelompok: "umum" }));

  const pengeluaranLuarList: ItemPengeluaran[] = db.pengeluaran
    .filter((p) => p.minggu_id !== null && !inRange(p.minggu_id))
    .sort(sortir)
    .map((p) => ({ id: p.id, tanggal: formatDate(tglTransaksi(p)), mingguLabel: labelUntuk(p.minggu_id), keterangan: p.keterangan, jumlah: p.jumlah, kelompok: "luar" }));

  // pengeluaran umum yang tanggalnya jatuh di dalam jendela periode ikut dihitung sebagai pengeluaran periode
  const umumDalamPeriode = db.pengeluaran
    .filter((p) => p.minggu_id === null && jendela && tglTransaksi(p) >= jendela[0] && tglTransaksi(p) <= jendela[1])
    .reduce((a, p) => a + p.jumlah, 0);

  const pengeluaranRange = pengeluaranList.reduce((a, p) => a + p.jumlah, 0) + umumDalamPeriode;
  const pengeluaranBefore = db.pengeluaran
    .filter((p) => p.minggu_id !== null && beforeRange(p.minggu_id))
    .reduce((a, p) => a + p.jumlah, 0);

  const saldoAwal = pemasukanBefore - pengeluaranBefore;
  const saldoAkhir = saldoAwal + pemasukanRange - pengeluaranRange;
  const global = totalKas(db);

  const mingguInRange = db.minggu.filter((m) => m.nomor >= dari && m.nomor <= sampai).sort((a, b) => a.nomor - b.nomor);
  const totalMinggu = mingguInRange.length;

  const rows: BarisLaporan[] = db.siswa
    .filter((s) => s.status === "aktif")
    .map((s) => {
      let lunasCount = 0;
      let dibayar = 0;
      let kurang = 0;
      const mLunas: number[] = [];
      const mKurang: number[] = [];
      for (const m of mingguInRange) {
        const st = statusBayar(db, s.id, m.id);
        dibayar += st.jumlah;
        if (st.status === "lunas") {
          lunasCount++;
          mLunas.push(m.nomor);
        } else {
          kurang += st.sisa;
          mKurang.push(m.nomor);
        }
      }
      const status: StatusBayar = kurang === 0 ? "lunas" : dibayar > 0 ? "sebagian" : "belum";
      return {
        nama: s.nama,
        status,
        lunasCount,
        totalMinggu,
        dibayar,
        kurang,
        mingguLunas: mLunas.join(", "),
        mingguKurang: mKurang.join(", "),
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama));

  const belum: ItemBelum[] = rows
    .filter((r) => r.status !== "lunas")
    .map((r) => ({ nama: r.nama, minggu: r.mingguKurang, kurang: r.kurang }));

  const periodeLabel = dari === sampai ? `Minggu ${dari}` : `Minggu ${dari} – ${sampai}`;
  const mAwal = mingguInRange[0];
  const mAkhir = mingguInRange[mingguInRange.length - 1];
  const periodeTanggal =
    mAwal?.mulai && mAkhir?.selesai ? `${formatDate(mAwal.mulai)} — ${formatDate(mAkhir.selesai)}` : "";

  return {
    dari,
    sampai,
    periodeLabel,
    periodeTanggal,
    saldoAwal,
    pemasukan: pemasukanRange,
    pengeluaran: pengeluaranRange,
    saldoAkhir,
    saldoGlobal: global.saldo,
    rows,
    belum,
    pengeluaranList,
    pengeluaranUmumList,
    pengeluaranLuarList,
    pengeluaranUmumTotal: pengeluaranUmumList.reduce((a, p) => a + p.jumlah, 0),
    pengeluaranLuarTotal: pengeluaranLuarList.reduce((a, p) => a + p.jumlah, 0),
    pengeluaranGrandTotal:
      pengeluaranList.reduce((a, p) => a + p.jumlah, 0) +
      pengeluaranUmumList.reduce((a, p) => a + p.jumlah, 0) +
      pengeluaranLuarList.reduce((a, p) => a + p.jumlah, 0),
    stats: {
      aktif: rows.length,
      lunas: rows.filter((r) => r.status === "lunas").length,
      sebagian: rows.filter((r) => r.status === "sebagian").length,
      belum: rows.filter((r) => r.status === "belum").length,
    },
    namaKelas: db.settings.namaKelas,
    sekolah: db.settings.sekolah,
    tahunAjaran: db.settings.tahunAjaran,
    kasMingguan: db.settings.kasMingguan,
    dicetak: formatDate(new Date().toISOString().slice(0, 10)),
  };
}
