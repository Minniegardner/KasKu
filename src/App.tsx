/**
 * KasKu — Sistem Manajemen Kas Kelas.
 * Routing (hash, ramah static hosting) + guard autentikasi + provider toast.
 */
import { lazy, Suspense } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import { ToastProvider } from "./components/ui";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import SiswaPage from "./pages/Siswa";
import PembayaranPage from "./pages/Pembayaran";
import PengeluaranPage from "./pages/Pengeluaran";
import PengaturanPage from "./pages/Pengaturan";

// jsPDF hanya dimuat saat membuka halaman laporan (code-splitting)
const LaporanPage = lazy(() => import("./pages/Laporan"));

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <span className="h-7 w-7 animate-spin rounded-full border-[3px] border-blue-200 border-t-blue-600" />
    </div>
  );
}

/** Route terlindungi: tanpa sesi valid → lempar ke /login. */
function RequireAuth() {
  const { username } = useAuth();
  if (!username) return <Navigate to="/login" replace />;
  return <Layout />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/siswa" element={<SiswaPage />} />
              <Route path="/pembayaran" element={<PembayaranPage />} />
              <Route path="/pengeluaran" element={<PengeluaranPage />} />
              <Route
                path="/laporan"
                element={
                  <Suspense fallback={<PageLoader />}>
                    <LaporanPage />
                  </Suspense>
                }
              />
              <Route path="/pengaturan" element={<PengaturanPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
