/** Model data — meniru skema SQLite (Siswa, Minggu, Pembayaran, Pengeluaran, User). */

export type StatusSiswa = "aktif" | "nonaktif";
export type StatusMinggu = "belum_mulai" | "berjalan" | "selesai";
export type StatusBayar = "lunas" | "sebagian" | "belum";

export interface Siswa {
  id: number;
  nama: string;
  status: StatusSiswa;
  created_at: string;
}

export interface Minggu {
  id: number;
  nomor: number; // 1 - 52
  status: StatusMinggu;
  mulai: string | null; // ISO date, opsional
  selesai: string | null;
}

export interface Pembayaran {
  id: number;
  siswa_id: number;
  minggu_id: number;
  jumlah: number; // nominal yang sudah dibayar
  status: Exclude<StatusBayar, "belum">; // "belum" direpresentasikan dengan tidak adanya record
  sisa: number; // 0 bila lunas
  catatan: string;
  created_at: string;
  updated_at: string;
}

export interface Pengeluaran {
  id: number;
  minggu_id: number | null; // null = pengeluaran umum (tanpa minggu)
  keterangan: string;
  jumlah: number;
  tanggal?: string; // YYYY-MM-DD — tanggal transaksi sebenarnya (fallback: created_at)
  created_at: string;
}

export interface User {
  id: number;
  username: string;
  password: string; // hash bcrypt
  created_at: string;
}

export interface Settings {
  namaKelas: string;
  sekolah: string;
  tahunAjaran: string;
  kasMingguan: number; // default Rp 5.000
  tanggalMulai: string | null; // tanggal mulai Minggu 1
}

export interface DB {
  version: number;
  siswa: Siswa[];
  minggu: Minggu[];
  pembayaran: Pembayaran[];
  pengeluaran: Pengeluaran[];
  users: User[];
  settings: Settings;
  seq: Record<string, number>;
  autoBackupAt: string | null;
}

/** Target pembayaran yang belum lunas untuk seorang siswa. */
export interface TargetMinggu {
  minggu: Minggu;
  due: number; // kekurangan yang harus dibayar
  tunggakan: boolean; // minggu berjalan/selesai yang belum lunas
}

export interface Alokasi {
  mingguId: number;
  nomor: number;
  bayar: number;
  statusAkhir: StatusBayar;
  sisaAkhir: number;
}
