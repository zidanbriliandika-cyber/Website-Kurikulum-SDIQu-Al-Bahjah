import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock, LogOut, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { TopHeader } from './components/layout/TopHeader.tsx';
import { ModulePageHeader } from './components/ui/DataState.tsx';
import { NAV_ITEMS } from './constants/navigation.ts';
import type { ModuleId } from './types/curriculum.ts';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { DatabaseSantriPage } from './pages/DatabaseSantriPage.tsx';
import { DatabaseKelasPage } from './pages/DatabaseKelasPage.tsx';
import { JurnalPage } from './pages/JurnalPage.tsx';
import { AbsensiPage } from './pages/AbsensiPage.tsx';
import { PenilaianPage } from './pages/PenilaianPage.tsx';
import { AdministrasiPembelajaranPage } from './pages/AdministrasiPembelajaranPage.tsx';
import { JadwalPage } from './pages/JadwalPage.tsx';
import { AdministrasiGuruPage } from './pages/AdministrasiGuruPage.tsx';
import { MonitoringPage } from './pages/MonitoringPage.tsx';
import { ProgramKurikulumPage } from './pages/ProgramKurikulumPage.tsx';
import { DatabaseModulPage } from './pages/DatabaseModulPage.tsx';
import { DataKelas6Page } from './pages/DataKelas6Page.tsx';
import { LaporanPage } from './pages/LaporanPage.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FirebaseProvider, useFirebaseAuth } from './firebase/authContext.tsx';
import { LoginScreen } from './components/auth/LoginScreen.tsx';
import { UserManagementModal } from './components/auth/UserManagementModal.tsx';
import { firestoreService } from './services/firestoreService.ts';

function getInitialModuleFromHash(): ModuleId {
  const hash = window.location.hash.replace(/^#/, '') as ModuleId;
  return NAV_ITEMS.some((item) => item.id === hash) ? hash : 'dashboard';
}

function AuthenticatedWorkspace() {
  const {
    authReady,
    firebaseUser,
    emailVerified,
    userAccount,
    profileStatus,
    roleProfile,
    authBusy,
    authError,
    authNotice,
    googleSignInEnabled,
    signInWithEmail,
    registerAccountWithEmail,
    sendPasswordReset,
    signInWithGoogle,
    resendVerificationEmail,
    reloadAuthUser,
    logout,
    refreshProfile,
  } = useFirebaseAuth();

  const [activeModule, setActiveModule] = useState<ModuleId>(getInitialModuleFromHash);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userManagerOpen, setUserManagerOpen] = useState(false);
  const [demoSeeded, setDemoSeeded] = useState(true);
  const [seedingBusy, setSeedingBusy] = useState(false);
  const [dataRefreshKey, setDataRefreshKey] = useState(0);

  const navigateToModule = (moduleId: ModuleId) => {
    setActiveModule(moduleId);
    if (window.location.hash !== `#${moduleId}`) {
      window.location.hash = moduleId;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onHashChange = () => {
      setActiveModule(getInitialModuleFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setActiveModule('dashboard');
      setMobileMenuOpen(false);
      setUserManagerOpen(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !emailVerified || !userAccount?.isActive) {
      return;
    }
    firestoreService
      .isDemoSeeded()
      .then(setDemoSeeded)
      .catch(() => setDemoSeeded(false));
  }, [authReady, firebaseUser, emailVerified, userAccount?.isActive]);

  const handleSeedDemo = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      setSeedingBusy(true);
      await firestoreService.seedDemoData(firebaseUser.uid, roleProfile.displayName);
      setDemoSeeded(true);
      setDataRefreshKey((k) => k + 1);
    } finally {
      setSeedingBusy(false);
    }
  }, [firebaseUser, roleProfile.displayName]);

  const currentNav = useMemo(
    () => NAV_ITEMS.find((item) => item.id === activeModule) ?? NAV_ITEMS[0],
    [activeModule]
  );

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F9F7]">
        <div className="rounded-xl border border-[#DCE8E1] bg-white px-6 py-5 text-center">
          <p className="font-display text-sm font-bold text-[#0E4B35]">
            Memeriksa Sesi Autentikasi Firebase...
          </p>
          <p className="mt-1 text-xs text-[#5A7568]">SIM Kurikulum SDIQu Al-Bahjah Cirebon</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <LoginScreen
        onSignInEmail={signInWithEmail}
        onRegisterAccount={registerAccountWithEmail}
        onSendPasswordReset={sendPasswordReset}
        onSignInGoogle={signInWithGoogle}
        showGoogleSignIn={googleSignInEnabled}
        busy={authBusy}
        error={authError}
        notice={authNotice}
      />
    );
  }

  if (!emailVerified) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F9F7] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#DCE8E1] bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F3ED] text-[#0E4B35]">
            <MailCheck className="h-6 w-6 text-[#9F7215]" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold text-[#0E4B35]">
            Verifikasi Email Diperlukan
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#4C6459]">
            Akun <span className="font-semibold text-[#0E4B35]">{firebaseUser.email}</span> harus
            memverifikasi alamat email terlebih dahulu agar Firestore Security Rules mengizinkan akses data.
          </p>
          {authError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="mt-3 rounded-lg border border-[#C7DFD1] bg-[#E9F3ED] px-3 py-2 text-xs text-[#0E4B35]">
              {authNotice}
            </div>
          )}
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void reloadAuthUser()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Saya Sudah Verifikasi — Periksa Ulang</span>
            </button>
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void resendVerificationEmail()}
              className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#CFE0D6] bg-white px-4 text-xs font-semibold text-[#0E4B35] hover:bg-[#F3F8F5] disabled:opacity-60"
            >
              Kirim Ulang Email Verifikasi
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profileStatus === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F9F7]">
        <div className="rounded-xl border border-[#DCE8E1] bg-white px-6 py-5 text-center">
          <p className="font-display text-sm font-bold text-[#0E4B35]">
            Memuat Profil & Hak Akses Pengguna...
          </p>
          <p className="mt-1 text-xs text-[#5A7568]">Menghubungkan ke Cloud Firestore</p>
        </div>
      </div>
    );
  }

  if (!userAccount || profileStatus === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F9F7] px-4">
        <div className="w-full max-w-lg rounded-2xl border border-red-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold text-[#11221B]">
            Gagal Memuat Profil Akun
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#4C6459]">
            {authError ||
              'Profil hak akses pengguna pada Cloud Firestore belum berhasil dimuat atau belum tersedia. Demi keamanan, akses ke Dashboard ditahan.'}
          </p>
          <div className="mt-4 rounded-lg border border-[#DCE8E1] bg-[#F8FBF9] p-3 text-left text-[11px] text-[#486256]">
            <p className="font-semibold text-[#0E4B35]">Informasi Sesi:</p>
            <p className="mt-1 font-mono break-all">UID: {firebaseUser.uid}</p>
            <p className="font-mono break-all">Email: {firebaseUser.email}</p>
          </div>
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void refreshProfile()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{authBusy ? 'Memuat Ulang...' : 'Coba Muat Ulang Profil'}</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar dari Sesi</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!userAccount.isActive) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F9F7] px-4">
        <div className="w-full max-w-lg rounded-2xl border border-[#E7D8B1] bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FBF6E8] text-[#9F7215]">
            <Clock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold text-[#0E4B35]">
            Menunggu Aktivasi Administrator
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#4C6459]">
            Akun <strong className="text-[#0E4B35]">{userAccount.displayName}</strong> ({firebaseUser.email})
            terdaftar dengan status <strong>belum aktif</strong>. Administrator harus mengaktifkan akun
            dan menetapkan peran (<span className="font-mono">role</span>) serta kelas ampu sebelum Anda
            dapat masuk ke Dashboard.
          </p>
          <div className="mt-4 rounded-lg border border-[#DCE8E1] bg-[#F8FBF9] p-3 text-left text-[11px] leading-relaxed text-[#486256]">
            <p className="font-semibold text-[#0E4B35]">Catatan Penetapan Administrator Pertama:</p>
            <p className="mt-1">
              Jika Anda pemilik proyek yang sedang menyiapkan Administrator pertama, ubah field{' '}
              <span className="font-mono">role: &quot;Administrator&quot;</span> dan{' '}
              <span className="font-mono">isActive: true</span> pada dokumen{' '}
              <span className="font-mono break-all">users/{userAccount.uid}</span> di Firebase Console, lalu
              klik tombol periksa ulang di bawah.
            </p>
          </div>
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void refreshProfile()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{authBusy ? 'Memeriksa...' : 'Periksa Status Aktivasi'}</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#CFE0D6] bg-white px-4 text-xs font-semibold text-[#3C564A] hover:bg-[#F3F8F5]"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar dari Sesi</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const uid = firebaseUser.uid;
  const isModuleAuthorized = roleProfile.allowedModules.includes(activeModule);

  const renderModulePage = () => {
    if (!isModuleAuthorized) {
      return (
        <div className="rounded-xl border border-[#E7D8B1] bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FBF6E8] text-[#9F7215]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#0E4B35]">
            Akses Halaman Dilindungi
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[#4C6459]">
            Halaman <strong className="text-[#0E4B35]">{currentNav.label}</strong> tidak tersedia untuk
            peran aktif Anda (<strong className="text-[#9F7215]">{roleProfile.role}</strong>). Sistem
            membatasi akses halaman dan kueri database sesuai kewenangan peran.
          </p>
          <button
            type="button"
            onClick={() => navigateToModule('dashboard')}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626]"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Dashboard
          </button>
        </div>
      );
    }

    const key = `${activeModule}-${dataRefreshKey}`;
    switch (activeModule) {
      case 'dashboard':
        return (
          <DashboardPage
            key={key}
            uid={uid}
            roleProfile={roleProfile}
            demoSeeded={demoSeeded}
            seedingBusy={seedingBusy}
            onSeedDemo={handleSeedDemo}
            onNavigate={navigateToModule}
          />
        );
      case 'database-santri':
        return <DatabaseSantriPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'database-kelas':
        return <DatabaseKelasPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'jurnal':
        return <JurnalPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'absensi':
        return <AbsensiPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'penilaian':
        return <PenilaianPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'administrasi-pembelajaran':
        return <AdministrasiPembelajaranPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'jadwal':
        return <JadwalPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'administrasi-guru':
        return <AdministrasiGuruPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'monitoring':
        return <MonitoringPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'program':
        return <ProgramKurikulumPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'modul':
        return <DatabaseModulPage key={key} uid={uid} roleProfile={roleProfile} />;
      case 'kelas-6':
        return <DataKelas6Page key={key} uid={uid} roleProfile={roleProfile} />;
      case 'laporan':
        return <LaporanPage key={key} uid={uid} roleProfile={roleProfile} />;
      default:
        return (
          <DashboardPage
            key={key}
            uid={uid}
            roleProfile={roleProfile}
            demoSeeded={demoSeeded}
            seedingBusy={seedingBusy}
            onSeedDemo={handleSeedDemo}
            onNavigate={navigateToModule}
          />
        );
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F6F9F7] text-[#11221B]">
      <Sidebar
        activeModule={activeModule}
        allowedModules={roleProfile.allowedModules}
        onSelectModule={navigateToModule}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          moduleId={activeModule}
          moduleTitle={currentNav.label}
          roleProfile={roleProfile}
          userEmail={firebaseUser.email}
          demoSeeded={demoSeeded}
          seedingBusy={seedingBusy}
          onSeedDemo={handleSeedDemo}
          onOpenUserManager={() => setUserManagerOpen(true)}
          onLogout={logout}
          onBackToDashboard={() => navigateToModule('dashboard')}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeModule === 'dashboard' ? (
            <div className="mb-5">
              <p className="text-xs text-[#4C6459]">{currentNav.description}</p>
            </div>
          ) : (
            <ModulePageHeader
              title={currentNav.label}
              description={currentNav.description}
              onBackToDashboard={() => navigateToModule('dashboard')}
            />
          )}

          {renderModulePage()}
        </main>

        <footer className="border-t border-[#DCE8E1] bg-white px-4 py-4 text-xs text-[#5A7568] sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1360px] flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <p>
              SDS Islam Qurani Al-Bahjah · Yayasan Al-Bahjah Cabang Cirebon 1 ·{' '}
              <span className="italic text-[#9F7215]">Menyemai Generasi Mulia</span>
            </p>
            <p className="font-mono tabular-nums text-[11px]">
              Cloud Firestore & Firebase Auth · TP 2026/2027 (Mode Data DEMO)
            </p>
          </div>
        </footer>
      </div>

      {roleProfile.canManageRoles && (
        <UserManagementModal
          open={userManagerOpen}
          currentUid={uid}
          onClose={() => setUserManagerOpen(false)}
          onRoleUpdated={refreshProfile}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <AuthenticatedWorkspace />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
