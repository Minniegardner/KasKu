/** Pengaturan: data kelas, akun & keamanan, minggu, backup/restore, reset. */
import { useRef, useState, type FormEvent } from "react";
import {
  exportJSON, getAutoBackup, importJSON, loadDemoData, reinitMinggu, replaceDB, resetSemua, saveSettings, useDB,
} from "../lib/db";
import { changeCredentials, useAuth } from "../lib/auth";
import { formatDateTime, namaFile, todayISO } from "../lib/format";
import { Button, Confirm, Field, Input, useToast } from "../components/ui";
import {
  IAlert, IDatabase, IDownload, IKey, IRefresh, ISettings, IUpload, IUsers,
} from "../components/icons";

export default function PengaturanPage() {
  const db = useDB();
  const { username, refresh } = useAuth();
  const { push } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  /* --- data kelas --- */
  const [kelas, setKelas] = useState(db.settings.namaKelas);
  const [sekolah, setSekolah] = useState(db.settings.sekolah);
  const [ta, setTa] = useState(db.settings.tahunAjaran);
  const [kas, setKas] = useState(String(db.settings.kasMingguan));
  const [tglMulai, setTglMulai] = useState(db.settings.tanggalMulai ?? todayISO());

  const simpanKelas = (e: FormEvent) => {
    e.preventDefault();
    if (kelas.trim().length < 2) return push("error", "Nama kelas tidak valid.");
    const k = Math.round(Number(kas) || 0);
    if (k <= 0) return push("error", "Nominal kas mingguan harus lebih dari 0.");
    saveSettings({ namaKelas: kelas.trim(), sekolah: sekolah.trim(), tahunAjaran: ta.trim(), kasMingguan: k, tanggalMulai: tglMulai || null });
    push("success", "Pengaturan kelas disimpan. Tanggal minggu dihitung ulang.");
  };

  /* --- akun --- */
  const [oldPass, setOldPass] = useState("");
  const [newUser, setNewUser] = useState(username ?? "");
  const [newPass, setNewPass] = useState("");
  const [newPass2, setNewPass2] = useState("");

  const simpanAkun = (e: FormEvent) => {
    e.preventDefault();
    if (!oldPass) return push("error", "Isi password lama untuk verifikasi.");
    if (newPass && newPass !== newPass2) return push("error", "Konfirmasi password baru tidak cocok.");
    const r = changeCredentials({
      oldPassword: oldPass,
      newUsername: newUser.trim() !== username ? newUser.trim() : undefined,
      newPassword: newPass || undefined,
    });
    if (!r.ok) return push("error", r.error ?? "Gagal mengubah akun.");
    refresh();
    setOldPass(""); setNewPass(""); setNewPass2("");
    push("success", "Kredensial berhasil diperbarui.");
  };

  /* --- backup --- */
  const doExport = () => {
    const blob = new Blob([exportJSON()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kasku_backup_${namaFile(todayISO())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    push("success", "Backup JSON berhasil diunduh.");
  };

  const doImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const r = importJSON(String(reader.result ?? ""));
      if (r.ok) push("success", "Database berhasil dipulihkan dari file backup.");
      else push("error", r.error ?? "Impor gagal.");
    };
    reader.readAsText(file);
  };

  const autoBackup = getAutoBackup();
  const [confirmResetMinggu, setConfirmResetMinggu] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);

  const berjalan = db.minggu.find((m) => m.status === "berjalan");

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Data kelas */}
      <form onSubmit={simpanKelas} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm animate-fade-up">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
          <ISettings className="h-4 w-4 text-blue-600" /> Data Kelas
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Nama Kelas"><Input value={kelas} onChange={(e) => setKelas(e.target.value)} placeholder="Kelas VIII-A" /></Field>
          <Field label="Sekolah"><Input value={sekolah} onChange={(e) => setSekolah(e.target.value)} placeholder="SMP Negeri 1 Nusantara" /></Field>
          <Field label="Tahun Ajaran"><Input value={ta} onChange={(e) => setTa(e.target.value)} placeholder="2025/2026" /></Field>
          <Field label="Kas Mingguan (Rp)" hint="Nominal default yang ditagihkan tiap minggu.">
            <Input type="number" min={0} step={500} value={kas} onChange={(e) => setKas(e.target.value)} className="tabular" />
          </Field>
          <Field label="Tanggal Mulai Minggu 1" hint="Tanggal tiap minggu (1–52) dihitung otomatis dari sini — muncul di laporan PDF.">
            <Input type="date" value={tglMulai} onChange={(e) => setTglMulai(e.target.value)} />
          </Field>
        </div>
        <Button type="submit" className="mt-5">Simpan Pengaturan Kelas</Button>
      </form>

      {/* Akun */}
      <form onSubmit={simpanAkun} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm animate-fade-up" style={{ animationDelay: "0.05s" }}>
        <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
          <IKey className="h-4 w-4 text-blue-600" /> Akun & Keamanan
        </h2>
        <p className="mt-1 text-xs text-slate-400">Login sebagai <b className="text-slate-600">{username}</b> • Password tersimpan sebagai hash bcrypt • Sesi aktif 12 jam.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Password Lama (wajib)"><Input type="password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} autoComplete="current-password" /></Field>
          <Field label="Username Baru"><Input value={newUser} onChange={(e) => setNewUser(e.target.value)} autoComplete="username" /></Field>
          <Field label="Password Baru" hint="Min. 8 karakter & beda dari yang lama. Kosongkan bila tidak ingin mengganti."><Input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} autoComplete="new-password" /></Field>
          <Field label="Konfirmasi Password Baru"><Input type="password" value={newPass2} onChange={(e) => setNewPass2(e.target.value)} autoComplete="new-password" /></Field>
        </div>
        <Button type="submit" variant="dark" className="mt-5">Perbarui Kredensial</Button>
      </form>

      {/* Minggu & data */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm animate-fade-up" style={{ animationDelay: "0.1s" }}>
        <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
          <IRefresh className="h-4 w-4 text-blue-600" /> Sistem 52 Minggu
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span className="rounded-full bg-blue-600/10 px-3 py-1 font-bold text-blue-700">
            Minggu berjalan: {berjalan ? berjalan.nomor : "—"}
          </span>
          <span className="rounded-full bg-green-100 px-3 py-1 font-bold text-green-700">{db.minggu.filter((m) => m.status === "selesai").length} selesai</span>
          <span className="rounded-full bg-slate-100 px-3 py-1 font-bold text-slate-500">{db.minggu.filter((m) => m.status === "belum_mulai").length} belum mulai</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setConfirmResetMinggu(true)}>
            <IRefresh className="h-4 w-4" /> Generate Ulang 52 Minggu
          </Button>
          {db.siswa.length === 0 && (
            <Button variant="outline" onClick={() => { loadDemoData(); push("success", "Data contoh dimuat."); }}>
              <IUsers className="h-4 w-4" /> Muat Data Contoh
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Generate ulang menyetel 52 minggu dari awal dan menghapus seluruh riwayat pembayaran — data siswa & pengeluaran tetap aman.
        </p>
      </section>

      {/* Backup & restore */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm animate-fade-up" style={{ animationDelay: "0.15s" }}>
        <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
          <IDatabase className="h-4 w-4 text-blue-600" /> Backup & Restore
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Auto-backup lokal: <b className="text-slate-600">{db.autoBackupAt ? formatDateTime(db.autoBackupAt) : "belum ada"}</b> — dibuat otomatis setiap ada perubahan.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={doExport}><IDownload className="h-4 w-4" /> Export Database (JSON)</Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}><IUpload className="h-4 w-4" /> Import dari File</Button>
          {autoBackup && (
            <Button variant="outline" onClick={() => setConfirmRestore(true)}>
              <IRefresh className="h-4 w-4" /> Pulihkan Auto-Backup
            </Button>
          )}
          <input
            ref={fileRef} type="file" accept=".json,application/json" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ""; }}
          />
        </div>
      </section>

      {/* Danger zone */}
      <section className="rounded-2xl border border-red-200 bg-red-50/50 p-6 shadow-sm animate-fade-up" style={{ animationDelay: "0.2s" }}>
        <h2 className="flex items-center gap-2 font-display text-sm font-bold text-red-700">
          <IAlert className="h-4 w-4" /> Zona Berbahaya
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-red-600/80">
          Menghapus seluruh data: siswa, pembayaran, pengeluaran, dan mengembalikan akun ke setelan pabrik. Lakukan export dulu bila perlu.
        </p>
        <Button variant="danger" className="mt-4" onClick={() => setConfirmResetAll(true)}>
          Hapus Semua Data & Reset
        </Button>
      </section>

      <Confirm
        open={confirmResetMinggu}
        title="Generate ulang 52 minggu?"
        message={<>Seluruh <b>riwayat pembayaran</b> akan dihapus dan 52 minggu disetel ulang (minggu 1 = berjalan). Data siswa dan pengeluaran tidak ikut terhapus.</>}
        confirmLabel="Ya, Generate Ulang"
        onConfirm={() => { reinitMinggu(); push("success", "52 minggu digenerate ulang. Riwayat pembayaran dihapus."); }}
        onClose={() => setConfirmResetMinggu(false)}
      />
      <Confirm
        open={confirmRestore}
        title="Pulihkan auto-backup?"
        message={<>Data saat ini akan <b>digantikan</b> dengan cadangan otomatis terakhir ({autoBackup ? formatDateTime(autoBackup.autoBackupAt ?? "") : ""}).</>}
        confirmLabel="Pulihkan"
        onConfirm={() => { if (autoBackup) { replaceDB(autoBackup); push("success", "Auto-backup dipulihkan."); } }}
        onClose={() => setConfirmRestore(false)}
      />
      <Confirm
        open={confirmResetAll}
        title="Hapus SEMUA data?"
        message={<>Tindakan ini <b>tidak bisa dibatalkan</b>. Semua siswa, pembayaran, dan pengeluaran dihapus, lalu akun kembali ke setelan pabrik. Pastikan sudah export backup bila perlu.</>}
        confirmLabel="Hapus Semua"
        onConfirm={() => { resetSemua(); refresh(); push("info", "Semua data dihapus. Aplikasi kembali ke kondisi awal."); }}
        onClose={() => setConfirmResetAll(false)}
      />
    </div>
  );
}
