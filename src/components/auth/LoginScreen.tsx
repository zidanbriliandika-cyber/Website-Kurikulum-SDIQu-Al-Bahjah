import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, LogIn, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import {
  PASSWORD_POLICY_HINT,
  validateEmailFormat,
  validatePasswordPolicy,
} from '../../utils/passwordPolicy.ts';

interface LoginScreenProps {
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onRegisterAccount: (displayName: string, email: string, password: string) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<void>;
  onSignInGoogle?: () => Promise<void>;
  showGoogleSignIn: boolean;
  busy: boolean;
  error: string | null;
  notice: string | null;
}

type AuthTab = 'login' | 'register' | 'reset';

export function LoginScreen({
  onSignInEmail,
  onRegisterAccount,
  onSendPasswordReset,
  onSignInGoogle,
  showGoogleSignIn,
  busy,
  error,
  notice,
}: LoginScreenProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  const [resetEmail, setResetEmail] = useState('');
  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const emailErr = validateEmailFormat(loginEmail);
    if (emailErr) {
      setLocalError(emailErr);
      return;
    }
    const passErr = validatePasswordPolicy(loginPassword);
    if (passErr) {
      setLocalError(passErr);
      return;
    }

    await onSignInEmail(loginEmail, loginPassword);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (regName.trim().length < 3) {
      setLocalError('Nama lengkap minimal 3 karakter.');
      return;
    }
    const emailErr = validateEmailFormat(regEmail);
    if (emailErr) {
      setLocalError(emailErr);
      return;
    }
    const passErr = validatePasswordPolicy(regPassword);
    if (passErr) {
      setLocalError(passErr);
      return;
    }
    if (regPassword !== regConfirm) {
      setLocalError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    await onRegisterAccount(regName, regEmail, regPassword);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const emailErr = validateEmailFormat(resetEmail);
    if (emailErr) {
      setLocalError(emailErr);
      return;
    }
    await onSendPasswordReset(resetEmail);
  };

  const displayError = localError || error;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F9F7] px-4 py-8 sm:px-6 lg:py-10">
      <div className="mx-auto my-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-[#DCE8E1] bg-white shadow-sm lg:grid lg:grid-cols-12">
        {/* Left Institutional Brand Column */}
        <div className="flex flex-col justify-between bg-[#0A3626] p-8 text-white lg:col-span-5 lg:p-9">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#DFB54E]/45 bg-[#0E4B35]">
                <svg viewBox="0 0 32 32" className="h-6 w-6 text-[#DFB54E]" fill="none" aria-hidden="true">
                  <path
                    d="M16 3L27 8.5V16C27 22.8 22.1 27.6 16 29.5C9.9 27.6 5 22.8 5 16V8.5L16 3Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M10.5 13.5C12.5 12.2 14.5 12.2 16 13.5C17.5 12.2 19.5 12.2 21.5 13.5V21C19.5 19.8 17.5 19.8 16 21C14.5 19.8 12.5 19.8 10.5 21V13.5Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div>
                <p className="font-display text-sm font-bold text-white">SIM Kurikulum Terpadu</p>
                <p className="text-xs font-medium text-[#DFB54E]">SDS Islam Qurani Al-Bahjah Cirebon</p>
              </div>
            </div>

            <p className="mt-8 text-xs font-semibold text-[#DFB54E]">
              Yayasan Al-Bahjah Cabang Cirebon 1 · Tahun Pelajaran 2026/2027
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold leading-snug text-white [text-wrap:balance]">
              Sistem Informasi Manajemen Bidang Kurikulum
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#CBE2D6]">
              Digitalisasi jurnal harian KBM, presensi santri, penilaian akademik & tahfidz, perangkat
              pembelajaran, serta pelaporan mutu —{' '}
              <span className="italic text-[#F3D785]">“Menyemai Generasi Mulia”</span>.
            </p>

            <div className="mt-7 space-y-2.5 border-t border-white/15 pt-5 text-xs text-[#D2E6DB]">
              <p className="font-semibold text-[#DFB54E]">Matriks Kewenangan Sistem</p>
              <p>
                <strong className="text-white">Administrator:</strong> Kelola penuh seluruh modul, akun pengguna, dan role RBAC.
              </p>
              <p>
                <strong className="text-white">Kepala Sekolah:</strong> Akses laporan & data kurikulum, supervisi, serta verifikasi jurnal & perangkat ajar.
              </p>
              <p>
                <strong className="text-white">Waka Kurikulum:</strong> Kelola kurikulum, jadwal, administrasi guru, monitoring, verifikasi, dan laporan.
              </p>
              <p>
                <strong className="text-white">Guru:</strong> Kelola jurnal, absensi, nilai, dan dokumen sesuai kelas ampu pribadi.
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-white/15 pt-4 text-xs text-[#B7D5C5]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#DFB54E]" />
              <p>
                Autentikasi Firebase Email/Password & Akun Google dengan validasi server-side Firestore
                Security Rules tanpa aktivasi otomatis atau hak akses di sisi peramban.
              </p>
            </div>
          </div>
        </div>

        {/* Right Authentication Form Column */}
        <div className="flex flex-col justify-center p-7 sm:p-9 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF4EF] pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#9F7215]">
                <Lock className="h-3.5 w-3.5" />
                <span>Portal Masuk Terproteksi</span>
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-[#0E4B35]">
                {tab === 'login'
                  ? 'Masuk ke Akun Kurikulum'
                  : tab === 'register'
                    ? 'Pendaftaran Akun Pendidik'
                    : 'Reset Kata Sandi Akun'}
              </h2>
            </div>

            <div className="flex rounded-lg bg-[#F1F7F4] p-1">
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  setTab('login');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'login' ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  setTab('register');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'register'
                    ? 'bg-[#0E4B35] text-white'
                    : 'text-[#486256] hover:text-[#0E4B35]'
                }`}
              >
                Daftar Akun
              </button>
            </div>
          </div>

          {displayError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              {displayError}
            </div>
          )}

          {notice && (
            <div className="mt-4 rounded-lg border border-[#C7DFD1] bg-[#E9F3ED] px-3.5 py-2.5 text-xs text-[#0E4B35]">
              {notice}
            </div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                  Alamat Email Sekolah
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="nama@sdiqualbahjah.sch.id"
                    className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#FAFDFB] pl-9 pr-3 text-sm text-[#11221B] placeholder:text-[#7D9589] focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="login-password" className="text-xs font-semibold text-[#0E4B35]">
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError(null);
                      setResetEmail(loginEmail);
                      setTab('reset');
                    }}
                    className="text-xs font-semibold text-[#9F7215] hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Min. 8 karakter (huruf besar, kecil & angka)"
                    className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#FAFDFB] pl-9 pr-10 text-sm text-[#11221B] placeholder:text-[#7D9589] focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B8478] hover:text-[#0E4B35]"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-[#5B7569]">{PASSWORD_POLICY_HINT}</p>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0E4B35] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0A3626] disabled:opacity-60"
              >
                <LogIn className="h-4 w-4 text-[#DFB54E]" />
                <span>{busy ? 'Memverifikasi...' : 'Masuk dengan Email & Password'}</span>
              </button>

              {showGoogleSignIn && onSignInGoogle && (
                <>
                  <div className="relative py-1.5">
                    <div className="absolute inset-0 flex items-center" aria-hidden="true">
                      <div className="w-full border-t border-[#E6F0EA]" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-[11px] font-medium text-[#6B8478]">
                        atau masuk dengan akun Google terdaftar
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onSignInGoogle()}
                    disabled={busy}
                    className="inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-[#CFE0D6] bg-white px-4 text-xs font-semibold text-[#0E4B35] transition-colors hover:bg-[#F3F8F5] disabled:opacity-60"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                      <path
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        fill="#4285F4"
                      />
                      <path
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        fill="#34A853"
                      />
                      <path
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        fill="#FBBC05"
                      />
                      <path
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        fill="#EA4335"
                      />
                    </svg>
                    <span>Masuk dengan Akun Google</span>
                  </button>
                  <p className="text-center text-[11px] text-[#5B7569]">
                    Pengguna Google baru otomatis berstatus <strong>Menunggu Aktivasi</strong> hingga disetujui Administrator.
                  </p>
                </>
              )}
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
              <div className="rounded-lg border border-[#E7D8B1] bg-[#FBF6E8] px-3.5 py-2.5 text-xs leading-relaxed text-[#70500D]">
                Akun baru otomatis berstatus <strong>Menunggu Aktivasi</strong> (role awal Guru, nonaktif)
                hingga diaktifkan oleh Administrator melalui menu Kelola Akun atau ditetapkan secara manual
                oleh pemilik proyek melalui Firebase Console untuk Administrator pertama.
              </div>

              <div>
                <label htmlFor="reg-name" className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                  Nama Lengkap & Gelar
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Contoh: Ust. Ahmad Fauzi"
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#FAFDFB] px-3 text-sm focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                  Alamat Email Resmi
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="nama@sdiqualbahjah.sch.id"
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#FAFDFB] px-3 text-sm focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-pass" className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                    Kata Sandi
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Huruf besar, kecil & angka"
                    className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#FAFDFB] px-3 text-sm focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-confirm" className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                    Konfirmasi Kata Sandi
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#FAFDFB] px-3 text-sm focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#5B7569]">{PASSWORD_POLICY_HINT}</p>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#C99A2E] px-5 text-sm font-bold text-[#082B1E] transition-colors hover:bg-[#DFB54E] disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                <span>{busy ? 'Mendaftarkan Akun...' : 'Daftarkan Akun (Menunggu Aktivasi)'}</span>
              </button>
            </form>
          )}

          {tab === 'reset' && (
            <form onSubmit={handleResetSubmit} className="mt-5 space-y-4">
              <p className="text-xs leading-relaxed text-[#4C6459]">
                Masukkan alamat email akun Anda. Firebase Authentication akan mengirimkan tautan untuk
                mengatur ulang kata sandi secara aman.
              </p>

              <div>
                <label htmlFor="reset-email" className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                  Alamat Email Terdaftar
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="nama@sdiqualbahjah.sch.id"
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#FAFDFB] px-3 text-sm focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
                >
                  Kirim Tautan Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    setTab('login');
                  }}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-[#CFE0D6] px-4 text-xs font-semibold text-[#3C564A] hover:bg-[#F3F8F5]"
                >
                  Kembali ke Masuk
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 rounded-lg border border-[#DCE8E1] bg-[#F8FBF9] px-3.5 py-2.5 text-xs text-[#3C564A]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#0E4B35]">
                Domain Aplikasi Preview (Sementara):
              </span>
              <code className="select-all rounded border border-[#CFE0D6] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0E4B35]">
                {currentHostname || 'Tidak tersedia'}
              </code>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-[#5A7568]">
        SDS Islam Qurani Al-Bahjah · Yayasan Al-Bahjah Cabang Cirebon 1 · Mode Data Simulasi (DEMO)
      </p>
    </div>
  );
}
