/**
 * Lapisan data KasKu.
 * Di lingkungan statis ini, localStorage berperan sebagai database SQLite
 * dengan skema yang sama (siswa, minggu, pembayaran, pengeluaran, user).
 * Semua mutasi berjalan lewat `mutate()` → tersimpan otomatis + auto-backup.
 */
import { useSyncExternalStore } from "react";
import bcrypt from "bcryptjs";
import type { DB, Minggu, Pengeluaran, Settings, Siswa } from "./types";
import { addDaysISO, todayISO } from "./format";

const KEY = "kasku_db_v1";
const AUTOBACKUP_KEY = "kasku_autobackup_v1";
export const TOTAL_MINGGU = 52;

/* ---------------------------------- seed ---------------------------------- */

export function buildMinggu(tanggalMulai: string | null): Minggu[] {
  return Array.from({ length: TOTAL_MINGGU }, (_, i) => ({
    id: i + 1,
    nomor: i + 1,
    status: i === 0 ? ("berjalan" as const) : ("belum_mulai" as const),
    mulai: tanggalMulai ? addDaysISO(tanggalMulai, i * 7) : null,
    selesai: tanggalMulai ? addDaysISO(tanggalMulai, i * 7 + 6) : null,
  }));
}

function defaultSettings(): Settings {
  return {
    namaKelas: "XII TPC",
    sekolah: "SMKN 1 CIKARANG SELATAN",
    tahunAjaran: "2025/2026",
    kasMingguan: 5000,
    tanggalMulai: todayISO(),
  };
}

export function seedDB(keepUsers?: DB["users"]): DB {
  const settings = defaultSettings();
  const users =
    keepUsers ?? [
      {
        id: 1,
        username: "bendahara",
        password: bcrypt.hashSync("bendahara123", 8),
        created_at: new Date().toISOString(),
      },
    ];
  return {
    version: 1,
    siswa: [],
    minggu: buildMinggu(settings.tanggalMulai),
    pembayaran: [],
    pengeluaran: [],
    users,
    settings,
    seq: { siswa: 0, pembayaran: 0, pengeluaran: 0, users: users.length },
    autoBackupAt: null,
  };
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed && Array.isArray(parsed.minggu) && Array.isArray(parsed.siswa) && parsed.settings) {
        // migrasi: ganti placeholder lama dengan data kelas sesungguhnya
        if (parsed.settings.namaKelas === "Kelas VIII-A") parsed.settings.namaKelas = "XII TPC";
        if (parsed.settings.sekolah === "SMP Negeri 1 Nusantara") parsed.settings.sekolah = "SMKN 1 CIKARANG SELATAN";
        // migrasi kredensial: bila password masih default LAMA (belum pernah diganti),
        // naikkan ke default baru. Password yang sudah diubah pengguna tidak disentuh.
        const u0 = parsed.users?.[0];
        if (u0 && bcrypt.compareSync("kas123", u0.password)) {
          u0.password = bcrypt.hashSync("bendahara123", 8);
          try { localStorage.setItem(KEY, JSON.stringify(parsed)); } catch { /* abaikan */ }
        }
        return { ...seedDB(), ...parsed };
      }
    }
  } catch {
    /* rusak → seed ulang */
  }
  const fresh = seedDB();
  try {
    localStorage.setItem(KEY, JSON.stringify(fresh));
  } catch { /* abaikan */ }
  return fresh;
}

/* --------------------------------- store ---------------------------------- */

let state: DB = load();
const listeners = new Set<() => void>();

export function getDB(): DB {
  return state;
}

export function subscribeDB(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Hook reaktif untuk komponen. */
export function useDB(): DB {
  return useSyncExternalStore(subscribeDB, getDB);
}

export function nextId(draft: DB, table: string): number {
  draft.seq[table] = (draft.seq[table] ?? 0) + 1;
  return draft.seq[table];
}

/** Jalankan mutasi: clone → ubah → simpan → notify. */
export function mutate(fn: (draft: DB) => void): void {
  const draft: DB = structuredClone(state);
  fn(draft);
  draft.autoBackupAt = new Date().toISOString();
  state = draft;
  try {
    const json = JSON.stringify(state);
    localStorage.setItem(KEY, json);
    localStorage.setItem(AUTOBACKUP_KEY, json); // auto-backup lokal
  } catch { /* penyimpanan penuh — abaikan */ }
  listeners.forEach((l) => l());
}

export function replaceDB(db: DB): void {
  state = db;
  try {
    const json = JSON.stringify(state);
    localStorage.setItem(KEY, json);
    localStorage.setItem(AUTOBACKUP_KEY, json);
  } catch { /* abaikan */ }
  listeners.forEach((l) => l());
}

/* ------------------------------- aksi: siswa ------------------------------ */

export function addSiswa(nama: string): Siswa {
  let created!: Siswa;
  mutate((d) => {
    created = {
      id: nextId(d, "siswa"),
      nama: nama.trim(),
      status: "aktif",
      created_at: new Date().toISOString(),
    };
    d.siswa.push(created);
  });
  return created;
}

export function updateSiswa(id: number, patch: Partial<Pick<Siswa, "nama" | "status">>): void {
  mutate((d) => {
    const s = d.siswa.find((x) => x.id === id);
    if (s) Object.assign(s, patch);
  });
}

export function deleteSiswa(id: number): void {
  mutate((d) => {
    d.siswa = d.siswa.filter((x) => x.id !== id);
    d.pembayaran = d.pembayaran.filter((p) => p.siswa_id !== id); // cascade
  });
}

/* ----------------------------- aksi: minggu ------------------------------- */

/** Jadikan `nomor` sebagai minggu berjalan; sebelumnya → selesai, sesudahnya → belum mulai. */
export function setMingguBerjalan(nomor: number): void {
  mutate((d) => {
    d.minggu = d.minggu.map((m) => ({
      ...m,
      status: m.nomor < nomor ? "selesai" : m.nomor === nomor ? "berjalan" : "belum_mulai",
    }));
  });
}

/** Reset 52 minggu & hapus semua pembayaran (siswa & pengeluaran tetap). */
export function reinitMinggu(): void {
  mutate((d) => {
    d.minggu = buildMinggu(d.settings.tanggalMulai);
    d.pembayaran = [];
    d.seq.pembayaran = 0;
  });
}

/* ---------------------------- aksi: pengeluaran --------------------------- */

export function addPengeluaran(input: { keterangan: string; jumlah: number; minggu_id: number | null; tanggal?: string }): Pengeluaran {
  let created!: Pengeluaran;
  mutate((d) => {
    created = {
      id: nextId(d, "pengeluaran"),
      minggu_id: input.minggu_id,
      keterangan: input.keterangan.trim(),
      jumlah: Math.max(0, Math.round(input.jumlah)),
      tanggal: input.tanggal ?? todayISO(),
      created_at: new Date().toISOString(),
    };
    d.pengeluaran.push(created);
  });
  return created;
}

export function updatePengeluaran(id: number, patch: Partial<Omit<Pengeluaran, "id" | "created_at">>): void {
  mutate((d) => {
    const p = d.pengeluaran.find((x) => x.id === id);
    if (p) Object.assign(p, patch);
  });
}

export function deletePengeluaran(id: number): void {
  mutate((d) => {
    d.pengeluaran = d.pengeluaran.filter((x) => x.id !== id);
  });
}

/* ------------------------------ aksi: settings ---------------------------- */

export function saveSettings(patch: Partial<Settings>): void {
  mutate((d) => {
    const oldStart = d.settings.tanggalMulai;
    Object.assign(d.settings, patch);
    if (patch.tanggalMulai && patch.tanggalMulai !== oldStart) {
      // hitung ulang tanggal tiap minggu, status tetap
      d.minggu = d.minggu.map((m) => ({
        ...m,
        mulai: addDaysISO(patch.tanggalMulai!, (m.nomor - 1) * 7),
        selesai: addDaysISO(patch.tanggalMulai!, (m.nomor - 1) * 7 + 6),
      }));
    }
    if (patch.kasMingguan !== undefined) {
      d.settings.kasMingguan = Math.max(0, Math.round(patch.kasMingguan));
    }
  });
}

/* --------------------------- backup & restore ----------------------------- */

export function exportJSON(): string {
  return JSON.stringify({ app: "kasku", exported_at: new Date().toISOString(), db: state }, null, 2);
}

export function importJSON(text: string): { ok: boolean; error?: string } {
  try {
    const parsed = JSON.parse(text);
    const db: DB = parsed?.db ?? parsed;
    if (!db || !Array.isArray(db.siswa) || !Array.isArray(db.minggu) || !Array.isArray(db.pembayaran) || !db.settings) {
      return { ok: false, error: "Format file tidak dikenali. Gunakan file backup KasKu (.json)." };
    }
    replaceDB({ ...seedDB(), ...db });
    return { ok: true };
  } catch {
    return { ok: false, error: "File JSON tidak valid / rusak." };
  }
}

export function getAutoBackup(): DB | null {
  try {
    const raw = localStorage.getItem(AUTOBACKUP_KEY);
    return raw ? (JSON.parse(raw) as DB) : null;
  } catch {
    return null;
  }
}

export function resetSemua(): void {
  replaceDB(seedDB());
}

/* ------------------------------ data contoh ------------------------------- */

const NAMA_CONTOH = [
  "Andi Saputra", "Bella Nuraini", "Citra Lestari", "Dimas Prasetyo",
  "Eka Ramadhani", "Fajar Nugroho", "Gita Permata", "Hasan Basri",
  "Intan Maulida", "Joko Santoso", "Kirana Dewi", "Lukman Hakim",
];

/** Isi data demo: 12 siswa, minggu 1–5 selesai, minggu 6 berjalan, beberapa tunggakan. */
export function loadDemoData(): void {
  mutate((d) => {
    if (d.siswa.length > 0) return;
    // minggu berjalan = 6
    d.minggu = d.minggu.map((m) => ({
      ...m,
      status: m.nomor < 6 ? "selesai" : m.nomor === 6 ? "berjalan" : "belum_mulai",
    }));
    const kas = d.settings.kasMingguan;
    const now = new Date().toISOString();

    d.siswa = NAMA_CONTOH.map((nama, i) => ({
      id: nextId(d, "siswa"),
      nama,
      status: i === 7 ? "nonaktif" : "aktif",
      created_at: now,
    }));

    const aturan: Array<[idxSiswa: number, mingguNomor: number, jenis: "B" | "S"]> = [
      [1, 3, "B"], [1, 4, "B"], [1, 6, "B"], // Bella nunggak 2 minggu + minggu ini
      [3, 5, "S"],                            // Dimas bayar sebagian di minggu 5
      [4, 6, "B"],                            // Eka belum minggu ini
      [6, 2, "B"], [6, 6, "B"],               // Gita nunggak
      [9, 4, "B"], [9, 5, "B"], [9, 6, "B"],  // Joko nunggak 3 minggu
    ];
    const pengecualian = new Set(aturan.map(([s, m]) => `${s}-${m}`));
    const sebagian = new Map(aturan.filter(([, , j]) => j === "S").map(([s, m]) => [`${s}-${m}`, Math.round(kas / 2)]));

    d.siswa.forEach((s, i) => {
      const batas = i === 7 ? 2 : 6; // Hasan nonaktif sejak minggu 2
      for (let m = 1; m <= batas; m++) {
        if (pengecualian.has(`${i}-${m}`)) {
          const sb = sebagian.get(`${i}-${m}`);
          if (sb !== undefined) {
            d.pembayaran.push({
              id: nextId(d, "pembayaran"),
              siswa_id: s.id,
              minggu_id: m,
              jumlah: sb,
              status: "sebagian",
              sisa: kas - sb,
              catatan: "Bayar sebagian",
              created_at: now,
              updated_at: now,
            });
          }
          continue; // belum bayar
        }
        d.pembayaran.push({
          id: nextId(d, "pembayaran"),
          siswa_id: s.id,
          minggu_id: m,
          jumlah: kas,
          status: "lunas",
          sisa: 0,
          catatan: "",
          created_at: now,
          updated_at: now,
        });
      }
    });

    const mingguBerjalanId = 6;
    const peng: Array<[string, number, number | null]> = [
      ["Beli spidol & penghapus papan tulis", 25000, 2],
      ["Fotokopi materi pelajaran", 15000, 3],
      ["Air minum galon kelas", 20000, mingguBerjalanId - 1],
      ["Iuran kebersihan (umum)", 10000, null],
    ];
    const tglMulai = d.settings.tanggalMulai ?? todayISO();
    peng.forEach(([keterangan, jumlah, mingguNomor]) => {
      d.pengeluaran.push({
        id: nextId(d, "pengeluaran"),
        minggu_id: mingguNomor,
        keterangan,
        jumlah,
        tanggal: mingguNomor === null ? todayISO() : addDaysISO(tglMulai, (mingguNomor - 1) * 7 + 2),
        created_at: now,
      });
    });
  });
}
