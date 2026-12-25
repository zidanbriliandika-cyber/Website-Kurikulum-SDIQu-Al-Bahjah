import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, db, googleProvider } from './config.ts';
import type { ModuleId, RoleProfile, UserAccountRecord, UserRole } from '../types/curriculum.ts';

export const ENABLE_GOOGLE_SIGN_IN = true;

const ALL_MODULES: ModuleId[] = [
  'dashboard',
  'database-santri',
  'database-kelas',
  'jurnal',
  'absensi',
  'penilaian',
  'administrasi-pembelajaran',
  'jadwal',
  'administrasi-guru',
  'monitoring',
  'program',
  'modul',
  'kelas-6',
  'laporan',
];

const GURU_BASE_MODULES: ModuleId[] = [
  'dashboard',
  'database-santri',
  'database-kelas',
  'jurnal',
  'absensi',
  'penilaian',
  'administrasi-pembelajaran',
  'jadwal',
  'administrasi-guru',
  'program',
  'modul',
];

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/email-already-in-use':
      return 'Email sudah terdaftar. Gunakan menu Masuk atau fitur Lupa Kata Sandi.';
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.';
    case 'auth/operation-not-allowed':
      return 'Login Google atau metode autentikasi ini belum diaktifkan di Firebase Console (Authentication -> Sign-in method).';
    case 'auth/unauthorized-domain':
      return 'Domain aplikasi ini belum terdaftar pada Authorized Domains di Firebase Console (Authentication -> Settings -> Authorized domains).';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terdaftar menggunakan metode masuk lain (Email & Password). Silakan masuk dengan Email & Password terlebih dahulu.';
    case 'auth/popup-blocked':
      return 'Jendela pop-up login Google diblokir oleh peramban. Izinkan pop-up untuk situs ini atau buka aplikasi di tab baru lalu coba kembali.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit lalu coba kembali.';
    case 'auth/user-disabled':
      return 'Akun ini dinonaktifkan pada Firebase Authentication.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Proses masuk dengan akun Google dibatalkan sebelum selesai.';
    default:
      return err instanceof Error ? err.message : 'Terjadi kendala saat autentikasi Firebase.';
  }
}

function formatProfileLoadError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'permission-denied') {
    return 'Akses ke profil pengguna di Cloud Firestore ditolak (permission-denied). Pastikan Security Rules yang sesuai sudah disetujui dan diterbitkan di Firebase Console, serta dokumen /users/{uid} tersedia.';
  }
  if (code === 'unavailable' || code === 'failed-precondition') {
    return 'Layanan Cloud Firestore sementara tidak dapat dijangkau. Periksa koneksi internet lalu coba muat ulang profil.';
  }
  return err instanceof Error
    ? err.message
    : 'Gagal memuat profil hak akses pengguna dari Cloud Firestore.';
}

export function buildRoleProfile(
  role: UserRole,
  displayName: string,
  assignedClasses: string[] = []
): RoleProfile {
  switch (role) {
    case 'Administrator':
      return {
        role: 'Administrator',
        displayName,
        title: 'Administrator Sistem',
        permissionsSummary:
          'Akses penuh seluruh modul, konfigurasi sistem, pembuatan & penonaktifan akun pengguna, pengaturan role, dan ekspor laporan.',
        allowedModules: ALL_MODULES,
        assignedClasses,
        canCreate: true,
        canVerify: true,
        canExport: true,
        canManageRoles: true,
      };
    case 'Kepala Sekolah':
      return {
        role: 'Kepala Sekolah',
        displayName,
        title: 'Kepala Sekolah',
        permissionsSummary:
          'Membaca seluruh laporan dan data kurikulum, melakukan supervisi & monitoring, serta memverifikasi jurnal dan perangkat ajar.',
        allowedModules: ALL_MODULES,
        assignedClasses,
        canCreate: false,
        canVerify: true,
        canExport: true,
        canManageRoles: false,
      };
    case 'Waka Kurikulum':
      return {
        role: 'Waka Kurikulum',
        displayName,
        title: 'Waka Bidang Kurikulum',
        permissionsSummary:
          'Mengelola administrasi kurikulum, jadwal pelajaran, monitoring, administrasi guru, verifikasi jurnal & perangkat ajar, dan laporan.',
        allowedModules: ALL_MODULES,
        assignedClasses,
        canCreate: true,
        canVerify: true,
        canExport: true,
        canManageRoles: false,
      };
    case 'Guru':
    default: {
      const hasGrade6 = assignedClasses.some((c) => c.toUpperCase().includes('6'));
      return {
        role: 'Guru',
        displayName,
        title: 'Guru Kelas & Tahfidz',
        permissionsSummary:
          'Menginput dan mengelola jurnal pembelajaran, absensi santri, penilaian, dan perangkat ajar sesuai kelas ampu.',
        allowedModules: hasGrade6 ? [...GURU_BASE_MODULES, 'kelas-6'] : GURU_BASE_MODULES,
        assignedClasses,
        canCreate: true,
        canVerify: false,
        canExport: false,
        canManageRoles: false,
      };
    }
  }
}

export type ProfileLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface FirebaseAuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  emailVerified: boolean;
  userAccount: UserAccountRecord | null;
  profileStatus: ProfileLoadStatus;
  roleProfile: RoleProfile;
  authBusy: boolean;
  authError: string | null;
  authNotice: string | null;
  googleSignInEnabled: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerAccountWithEmail: (displayName: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadAuthUser: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [userAccount, setUserAccount] = useState<UserAccountRecord | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileLoadStatus>('idle');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const ensureAndLoadUserProfile = useCallback(async (user: User) => {
    if (!user.emailVerified) {
      setUserAccount(null);
      setProfileStatus('idle');
      return;
    }

    setProfileStatus('loading');
    setAuthError(null);

    const userRef = doc(db, 'users', user.uid);
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');

    try {
      const snap = await getDoc(userRef);
      const currentProvider = user.providerData[0]?.providerId || 'password';
      if (snap.exists()) {
        const data = snap.data();
        const role: UserRole =
          data.role === 'Administrator' ||
          data.role === 'Kepala Sekolah' ||
          data.role === 'Waka Kurikulum' ||
          data.role === 'Guru'
            ? data.role
            : 'Guru';
        const activeFlag = data.isActive === true;

        // Sinkronisasi metadata non-hak-akses (status verifikasi & provider) untuk akun aktif
        if (
          activeFlag &&
          (data.emailVerifiedStatus !== Boolean(user.emailVerified) ||
            data.authProvider !== currentProvider)
        ) {
          try {
            const syncBatch = writeBatch(db);
            syncBatch.update(userRef, {
              emailVerifiedStatus: Boolean(user.emailVerified),
              authProvider: currentProvider,
              updatedAt: serverTimestamp(),
            });
            await syncBatch.commit();
          } catch {
            // Non-blocking sync
          }
        }

        setUserAccount({
          uid: String(data.uid ?? user.uid),
          displayName: String(data.displayName ?? user.displayName ?? 'Pengguna'),
          email: user.email ?? undefined,
          role,
          teacherId: typeof data.teacherId === 'string' ? data.teacherId : undefined,
          assignedClasses: Array.isArray(data.assignedClasses)
            ? data.assignedClasses.filter((c): c is string => typeof c === 'string')
            : [],
          isActive: activeFlag,
          emailVerifiedStatus: Boolean(user.emailVerified),
          authProvider: typeof data.authProvider === 'string' ? data.authProvider : currentProvider,
        });
        setProfileStatus('ready');
        return;
      }

      // Pengguna baru (Email/Password maupun Google) yang belum memiliki dokumen profil hanya boleh
      // mendaftarkan profil awal berstatus nonaktif (isActive: false, role: 'Guru') agar menunggu
      // aktivasi Administrator atau penetapan manual Administrator pertama di Firebase Console.
      const safeName = (user.displayName || user.email?.split('@')[0] || 'Pengguna Baru')
        .trim()
        .slice(0, 100);
      const safeEmail = (user.email || 'no-email@local.demo').trim().toLowerCase().slice(0, 160);

      const batch = writeBatch(db);
      batch.set(userRef, {
        uid: user.uid,
        displayName: safeName.length >= 2 ? safeName : 'Pengguna Baru',
        role: 'Guru',
        teacherId: user.uid,
        assignedClasses: [],
        isActive: false,
        emailVerifiedStatus: Boolean(user.emailVerified),
        authProvider: currentProvider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(privateRef, {
        email: safeEmail,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setUserAccount({
        uid: user.uid,
        displayName: safeName.length >= 2 ? safeName : 'Pengguna Baru',
        email: safeEmail,
        role: 'Guru',
        teacherId: user.uid,
        assignedClasses: [],
        isActive: false,
        emailVerifiedStatus: Boolean(user.emailVerified),
        authProvider: currentProvider,
      });
      setProfileStatus('ready');
    } catch (error) {
      setUserAccount(null);
      setProfileStatus('error');
      setAuthError(formatProfileLoadError(error));
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setEmailVerified(Boolean(user?.emailVerified));
      setAuthError(null);
      if (user) {
        await ensureAndLoadUserProfile(user);
      } else {
        setUserAccount(null);
        setProfileStatus('idle');
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [ensureAndLoadUserProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      setAuthBusy(true);
      setAuthError(null);
      setAuthNotice(null);
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const registerAccountWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      try {
        setAuthBusy(true);
        setAuthError(null);
        setAuthNotice(null);
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 100) });
        await sendEmailVerification(cred.user);
        setAuthNotice(
          'Akun berhasil dibuat. Silakan buka tautan verifikasi di email Anda lalu klik "Sudah Verifikasi". Akun baru berstatus Menunggu Aktivasi sampai diaktifkan Administrator.'
        );
      } catch (err) {
        setAuthError(formatAuthError(err));
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      setAuthBusy(true);
      setAuthError(null);
      setAuthNotice(null);
      await sendPasswordResetEmail(auth, email.trim());
      setAuthNotice('Tautan reset kata sandi telah dikirim ke alamat email Anda.');
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      setAuthBusy(true);
      setAuthError(null);
      setAuthNotice(null);
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.email) {
        await signOut(auth);
        setAuthError(
          'Akun Google tidak memiliki alamat email aktif. Silakan gunakan akun Google lain atau Email & Password.'
        );
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      setAuthBusy(true);
      setAuthError(null);
      await sendEmailVerification(auth.currentUser);
      setAuthNotice('Email verifikasi ulang telah dikirim ke alamat email Anda.');
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const reloadAuthUser = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    try {
      setAuthBusy(true);
      setAuthError(null);
      await current.reload();
      await current.getIdToken(true);
      const refreshed = auth.currentUser;
      setFirebaseUser(refreshed);
      const verified = Boolean(refreshed?.emailVerified);
      setEmailVerified(verified);
      if (refreshed && verified) {
        setAuthNotice(null);
        await ensureAndLoadUserProfile(refreshed);
      } else {
        setAuthNotice('Email belum terverifikasi. Klik tautan pada email Anda lalu coba lagi.');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, [ensureAndLoadUserProfile]);

  const logout = useCallback(async () => {
    try {
      setAuthBusy(true);
      await signOut(auth);
      setFirebaseUser(null);
      setEmailVerified(false);
      setUserAccount(null);
      setProfileStatus('idle');
      setAuthError(null);
      setAuthNotice(null);
      if (window.location.hash !== '#dashboard') {
        window.location.hash = 'dashboard';
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const targetUser = auth.currentUser ?? firebaseUser;
    if (!targetUser) return;
    try {
      setAuthBusy(true);
      setAuthError(null);
      await ensureAndLoadUserProfile(targetUser);
    } catch (err) {
      setProfileStatus('error');
      setAuthError(formatProfileLoadError(err));
    } finally {
      setAuthBusy(false);
    }
  }, [firebaseUser, ensureAndLoadUserProfile]);

  const roleProfile = useMemo(() => {
    const role: UserRole = userAccount?.role ?? 'Guru';
    const name = userAccount?.displayName ?? firebaseUser?.displayName ?? 'Pengguna';
    return buildRoleProfile(role, name, userAccount?.assignedClasses ?? []);
  }, [userAccount, firebaseUser]);

  const value = useMemo(
    () => ({
      authReady,
      firebaseUser,
      emailVerified,
      userAccount,
      profileStatus,
      roleProfile,
      authBusy,
      authError,
      authNotice,
      googleSignInEnabled: ENABLE_GOOGLE_SIGN_IN,
      signInWithEmail,
      registerAccountWithEmail,
      sendPasswordReset,
      signInWithGoogle,
      resendVerificationEmail,
      reloadAuthUser,
      logout,
      refreshProfile,
    }),
    [
      authReady,
      firebaseUser,
      emailVerified,
      userAccount,
      profileStatus,
      roleProfile,
      authBusy,
      authError,
      authNotice,
      signInWithEmail,
      registerAccountWithEmail,
      sendPasswordReset,
      signInWithGoogle,
      resendVerificationEmail,
      reloadAuthUser,
      logout,
      refreshProfile,
    ]
  );

  return (
    <FirebaseAuthContext.Provider value={value}>
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth harus digunakan di dalam FirebaseProvider.');
  }
  return ctx;
}
