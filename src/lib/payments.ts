/**
 * Logika inti pembayaran kas:
 * - status per siswa per minggu (lunas / sebagian / belum)
 * - daftar minggu yang belum lunas, tunggakan diprioritaskan
 * - alokasi nominal ke beberapa minggu sekaligus (greedy, tunggakan dulu)
 * - commit mutasi ke store
 */
import { mutate, nextId, getDB } from "./db";
import type { Alokasi, DB, Pembayaran, StatusBayar, TargetMinggu } from "./types";

export function getRecord(db: DB, siswaId: number, mingguId: number): Pembayaran | undefined {
  return db.pembayaran.find((p) => p.siswa_id === siswaId && p.minggu_id === mingguId);
}

export function statusBayar(db: DB, siswaId: number, mingguId: number): { status: StatusBayar; jumlah: number; sisa: number } {
  const rec = getRecord(db, siswaId, mingguId);
  const kas = db.settings.kasMingguan;
  if (!rec) return { status: "belum", jumlah: 0, sisa: kas };
  return { status: rec.status, jumlah: rec.jumlah, sisa: rec.sisa };
}

/** Semua minggu yang belum lunas untuk seorang siswa; tunggakan (minggu berjalan/selesai) diurutkan paling awal. */
export function targetBelumLunas(db: DB, siswaId: number): TargetMinggu[] {
  const kas = db.settings.kasMingguan;
  const list: TargetMinggu[] = [];
  for (const m of db.minggu) {
    if (m.status === "belum_mulai") continue; // hanya minggu berjalan & selesai yang relevan
    const st = statusBayar(db, siswaId, m.id);
    if (st.status === "lunas") continue;
    list.push({ minggu: m, due: st.sisa, tunggakan: true });
  }
  return list.sort((a, b) => a.minggu.nomor - b.minggu.nomor);
}

export function tunggakanTotal(db: DB, siswaId: number): number {
  return targetBelumLunas(db, siswaId).reduce((acc, t) => acc + t.due, 0);
}

/** Total kekurangan per siswa (untuk ringkasan). */
export function rekapSiswa(db: DB, siswaId: number): { dibayar: number; tunggakan: number; lunas: number; elapsed: number } {
  const elapsedMinggu = db.minggu.filter((m) => m.status !== "belum_mulai");
  let dibayar = 0;
  let lunas = 0;
  let tunggakan = 0;
  for (const m of elapsedMinggu) {
    const st = statusBayar(db, siswaId, m.id);
    dibayar += st.jumlah;
    if (st.status === "lunas") lunas++;
    else tunggakan += st.sisa;
  }
  return { dibayar, tunggakan, lunas, elapsed: elapsedMinggu.length };
}

/**
 * Alokasikan `amount` ke daftar target (urut). Greedy: minggu terlama diprioritaskan.
 * Jika nominal kurang → minggu terakhir yang terjangkau menjadi "sebagian".
 */
export function alokasikan(amount: number, targets: TargetMinggu[], kas: number): Alokasi[] {
  let sisaUang = Math.max(0, Math.round(amount));
  return targets.map((t) => {
    const sudah = kas - t.due; // yang sudah dibayar di minggu ini
    const bayar = Math.min(sisaUang, t.due);
    sisaUang -= bayar;
    const total = sudah + bayar;
    const statusAkhir: StatusBayar = bayar === 0 && total < kas ? (total > 0 ? "sebagian" : "belum") : total >= kas ? "lunas" : "sebagian";
    return {
      mingguId: t.minggu.id,
      nomor: t.minggu.nomor,
      bayar,
      statusAkhir,
      sisaAkhir: Math.max(0, kas - total),
    };
  });
}

/** Simpan pembayaran: satu atau beberapa minggu sekaligus. */
export function commitPembayaran(siswaId: number, alokasi: Alokasi[], catatan: string): void {
  mutate((d) => {
    const now = new Date().toISOString();
    for (const a of alokasi) {
      if (a.bayar <= 0 && a.statusAkhir === "belum") continue;
      const existing = d.pembayaran.find((p) => p.siswa_id === siswaId && p.minggu_id === a.mingguId);
      if (existing) {
        existing.jumlah += a.bayar;
        existing.sisa = a.sisaAkhir;
        existing.status = a.statusAkhir === "lunas" ? "lunas" : "sebagian";
        if (catatan.trim()) existing.catatan = catatan.trim();
        existing.updated_at = now;
      } else if (a.bayar > 0) {
        d.pembayaran.push({
          id: nextId(d, "pembayaran"),
          siswa_id: siswaId,
          minggu_id: a.mingguId,
          jumlah: a.bayar,
          status: a.statusAkhir === "lunas" ? "lunas" : "sebagian",
          sisa: a.sisaAkhir,
          catatan: catatan.trim(),
          created_at: now,
          updated_at: now,
        });
      }
    }
  });
}

/** Ceklis cepat: tandai lunas penuh atau batalkan pembayaran minggu tersebut. */
export function toggleLunas(siswaId: number, mingguId: number, lunas: boolean): void {
  mutate((d) => {
    const kas = d.settings.kasMingguan;
    const now = new Date().toISOString();
    const idx = d.pembayaran.findIndex((p) => p.siswa_id === siswaId && p.minggu_id === mingguId);
    if (lunas) {
      if (idx >= 0) {
        d.pembayaran[idx].jumlah = kas;
        d.pembayaran[idx].sisa = 0;
        d.pembayaran[idx].status = "lunas";
        d.pembayaran[idx].updated_at = now;
      } else {
        d.pembayaran.push({
          id: nextId(d, "pembayaran"),
          siswa_id: siswaId,
          minggu_id: mingguId,
          jumlah: kas,
          status: "lunas",
          sisa: 0,
          catatan: "",
          created_at: now,
          updated_at: now,
        });
      }
    } else if (idx >= 0) {
      d.pembayaran.splice(idx, 1); // batalkan → kembali "belum"
    }
  });
}

/** Edit nominal pembayaran tertentu (mendukung pembayaran sebagian / pelunasan sisa). */
export function updatePembayaran(id: number, jumlah: number, catatan: string): void {
  mutate((d) => {
    const kas = d.settings.kasMingguan;
    const rec = d.pembayaran.find((p) => p.id === id);
    if (!rec) return;
    const j = Math.max(0, Math.round(jumlah));
    if (j === 0) {
      d.pembayaran = d.pembayaran.filter((p) => p.id !== id);
      return;
    }
    rec.jumlah = j;
    rec.sisa = Math.max(0, kas - j);
    rec.status = j >= kas ? "lunas" : "sebagian";
    rec.catatan = catatan.trim();
    rec.updated_at = new Date().toISOString();
  });
}

export function hapusPembayaran(id: number): void {
  mutate((d) => {
    d.pembayaran = d.pembayaran.filter((p) => p.id !== id);
  });
}

/** Bulk: lunaskan semua siswa aktif yang belum lunas di minggu tertentu. */
export function bulkLunas(mingguId: number): number {
  const d0 = getDB();
  const kas = d0.settings.kasMingguan;
  const belum = d0.siswa.filter((s) => s.status === "aktif" && statusBayar(d0, s.id, mingguId).status !== "lunas");
  if (belum.length === 0) return 0;
  mutate((d) => {
    const now = new Date().toISOString();
    for (const s of belum) {
      d.pembayaran.push({
        id: nextId(d, "pembayaran"),
        siswa_id: s.id,
        minggu_id: mingguId,
        jumlah: kas,
        status: "lunas",
        sisa: 0,
        catatan: "Bulk: tandai lunas semua",
        created_at: now,
        updated_at: now,
      });
    }
  });
  return belum.length;
}

/* ------------------------------ statistik -------------------------------- */

export function statistikMinggu(db: DB, mingguId: number) {
  const aktif = db.siswa.filter((s) => s.status === "aktif");
  let lunas = 0;
  let sebagian = 0;
  let terkumpul = 0;
  for (const s of aktif) {
    const st = statusBayar(db, s.id, mingguId);
    if (st.status === "lunas") lunas++;
    else if (st.status === "sebagian") sebagian++;
    terkumpul += st.jumlah;
  }
  return {
    total: aktif.length,
    lunas,
    sebagian,
    belum: aktif.length - lunas - sebagian,
    terkumpul,
    target: aktif.length * db.settings.kasMingguan,
  };
}

export function totalKas(db: DB): { pemasukan: number; pengeluaran: number; saldo: number } {
  const pemasukan = db.pembayaran.reduce((a, p) => a + p.jumlah, 0);
  const pengeluaran = db.pengeluaran.reduce((a, p) => a + p.jumlah, 0);
  return { pemasukan, pengeluaran, saldo: pemasukan - pengeluaran };
}

/** Pemasukan per nomor minggu (untuk grafik mini). */
export function pemasukanPerMinggu(db: DB): Map<number, number> {
  const map = new Map<number, number>();
  for (const p of db.pembayaran) {
    const nomor = db.minggu.find((m) => m.id === p.minggu_id)?.nomor;
    if (nomor) map.set(nomor, (map.get(nomor) ?? 0) + p.jumlah);
  }
  return map;
}
