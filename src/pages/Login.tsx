/** Halaman login bendahara — panel kiri bergaya buku kas, kanan form. */
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { login, useAuth } from "../lib/auth";
import { Button, Field, Input, useToast } from "../components/ui";
import { IBook, ICheck, ICoins, IEye, IReport, IWallet } from "../components/icons";

const BARIS_DEMO = [
  { mg: 6, nama: "Andi Saputra", st: "LUNAS" },
  { mg: 6, nama: "Bella Nuraini", st: "BELUM" },
  { mg: 6, nama: "Citra Lestari", st: "LUNAS" },
  { mg: 5, nama: "Dimas Prasetyo", st: "SEBAGIAN" },
];

export default function Login() {
  const { username, refresh } = useAuth();
  const navigate = useNavigate();
  const { push } = useToast();
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  if (username) return <Navigate to="/dashboard" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!u.trim() || !p) {
      setErr("Username dan password wajib diisi.");
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      const r = login(u, p);
      setLoading(false);
      if (r.ok) {
        refresh();
        push("success", `Selamat datang kembali, ${u.trim()}!`);
        navigate("/dashboard", { replace: true });
      } else {
        setErr(r.error ?? "Gagal masuk.");
      }
    }, 450);
  };

  return (
    <div className="flex min-h-screen">
      {/* Panel kiri: suasana buku kas */}
      <div className="ledger-lines relative hidden w-[46%] flex-col justify-between overflow-hidden bg-slate-900 p-10 lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-600 shadow-lg shadow-blue-600/40">
            <ICoins className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="font-display text-xl font-bold text-white">KasKu</p>
            <p className="text-xs text-slate-400">Buku Kas Kelas Digital</p>
          </div>
        </div>

        <div className="max-w-md">
          <h1 className="font-display text-4xl font-bold leading-[1.15] tracking-tight text-white">
            Uang kas kelas tercatat rapi, <span className="text-blue-400">minggu demi minggu.</span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Gantikan buku catatan manual. Ceklis yang sudah bayar, kejar tunggakan otomatis,
            dan cetak laporan PDF resmi dalam sekali klik.
          </p>

          {/* Kartu buku kas animasi */}
          <div className="mt-8 overflow-hidden rounded-xl bg-white/[0.06] shadow-2xl ring-1 ring-white/10 backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <span className="flex items-center gap-2 font-display text-xs font-semibold text-slate-300">
                <IBook className="h-4 w-4 text-blue-400" /> Buku Kas — Minggu 6
              </span>
              <span className="tabular text-xs font-bold text-green-400">+Rp 15.000</span>
            </div>
            <ul>
              {BARIS_DEMO.map((b, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between border-b border-white/5 px-4 py-2.5 text-sm animate-fade-up"
                  style={{ animationDelay: `${0.25 + i * 0.18}s` }}
                >
                  <span className="text-slate-300">
                    <span className="mr-2 text-[10px] font-bold text-slate-500">MG{b.mg}</span>
                    {b.nama}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      b.st === "LUNAS" ? "bg-green-500/15 text-green-400" : b.st === "SEBAGIAN" ? "bg-amber-500/15 text-amber-400" : "bg-red-500/15 text-red-400"
                    }`}
                  >
                    {b.st}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <ul className="mt-8 space-y-3">
            {[
              { icon: IWallet, text: "Bayar beberapa minggu sekaligus — tunggakan diprioritaskan otomatis" },
              { icon: ICheck, text: "Ceklis cepat per siswa, dukungan pembayaran sebagian (mis. Rp 2.500)" },
              { icon: IReport, text: "Laporan PDF formal: ringkasan, tabel siswa, pengeluaran & tanda tangan" },
            ].map((f, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-slate-300">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-blue-600/20 text-blue-400">
                  <f.icon className="h-3.5 w-3.5" />
                </span>
                {f.text}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-500">Data tersimpan aman di perangkat ini • Cadangan otomatis setiap perubahan</p>
      </div>

      {/* Panel kanan: form */}
      <div className="dot-grid flex flex-1 items-center justify-center bg-canvas px-6 py-10">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-600">
              <ICoins className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="font-display text-xl font-bold text-slate-900">KasKu</p>
              <p className="text-xs text-slate-500">Buku Kas Kelas Digital</p>
            </div>
          </div>

          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">Masuk sebagai Bendahara</h2>
          <p className="mt-1 text-sm text-slate-500">Kelola kas kelas {`—`} 52 minggu dalam satu buku.</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <Field label="Username">
              <Input value={u} onChange={(e) => setU(e.target.value)} placeholder="bendahara" autoComplete="username" autoFocus />
            </Field>
            <Field label="Password">
              <div className="relative">
                <Input
                  type={show ? "text" : "password"}
                  value={p}
                  onChange={(e) => setP(e.target.value)}
                  placeholder="••••••"
                  autoComplete="current-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
                >
                  <IEye className="h-4 w-4" />
                </button>
              </div>
            </Field>

            {err && (
              <p className="rounded-lg bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700 ring-1 ring-inset ring-red-200 animate-pop">
                {err}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Memeriksa...
                </>
              ) : (
                "Masuk ke Buku Kas"
              )}
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-dashed border-blue-300 bg-blue-50/60 px-4 py-3">
            <p className="text-xs leading-relaxed text-blue-800">
              <span className="font-bold">Akun demo:</span> bendahara / kas123
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => { setU("bendahara"); setP("kas123"); setErr(""); }}>
              Isi otomatis
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
