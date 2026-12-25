import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  getProvisioningAuth,
  handleFirestoreError,
} from '../firebase/config.ts';
import type {
  AbsensiRecord,
  AcademicYearItem,
  AdminGuruRecord,
  AdminPembelajaranDoc,
  AssessmentItem,
  AttendanceChangeLog,
  AttendanceSessionItem,
  DashboardSummary,
  DatabaseModulItem,
  DataKelas6Item,
  DiplomaRecordItem,
  GraduateRecordItem,
  JadwalEntry,
  JurnalEntry,
  LaporanItem,
  MonitoringItem,
  PenilaianRecord,
  ProgramKurikulumItem,
  SchoolClassItem,
  StudentMasterItem,
  TkaResultItem,
  UserAccountRecord,
  UserRole,
  UsResultItem,
} from '../types/curriculum.ts';

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value.trim() : String(value ?? '').trim();
  const safe = str || fallback;
  return safe.slice(0, maxLen);
}

function clampNum(value: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(value);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function ensureDemoLabel(value: string, maxLen: number): string {
  const base = value.trim();
  if (!base) return '[DEMO]';
  const tagged = base.includes('[DEMO]') ? base : `${base} [DEMO]`;
  return tagged.slice(0, maxLen);
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function isLeadershipRole(role: UserRole): boolean {
  return role === 'Administrator' || role === 'Kepala Sekolah' || role === 'Waka Kurikulum';
}

function calcPredikat(nilaiAkhir: number): PenilaianRecord['predikat'] {
  return nilaiAkhir >= 88 ? 'A' : nilaiAkhir >= 76 ? 'B' : nilaiAkhir >= 65 ? 'C' : 'D';
}

function calcBerkasPercent(b: AdminGuruRecord['berkasWajib']): number {
  const flags = [b.skMengajar, b.protaPromes, b.modulAjar, b.jurnalHarian, b.daftarNilai];
  const done = flags.filter(Boolean).length;
  return Math.round((done / 5) * 100);
}

async function scopedList<T>(
  collectionName: string,
  role: UserRole,
  uid: string,
  ownerField: 'ownerUid' | 'waliKelasUid' | 'teacherUid' | null,
  maxItems = 100
): Promise<T[]> {
  try {
    const constraints: QueryConstraint[] = [];
    if (!isLeadershipRole(role) && ownerField) {
      constraints.push(where(ownerField, '==', uid));
    }
    constraints.push(limit(maxItems));
    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export const firestoreService = {
  // ---------------- RBAC Users ----------------
  async listUsers(): Promise<UserAccountRecord[]> {
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      const baseUsers: UserAccountRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          displayName: String(data.displayName ?? 'Pengguna'),
          role: (data.role as UserRole) ?? 'Guru',
          teacherId: typeof data.teacherId === 'string' ? data.teacherId : undefined,
          assignedClasses: Array.isArray(data.assignedClasses) ? data.assignedClasses : [],
          isActive: Boolean(data.isActive ?? true),
          emailVerifiedStatus:
            typeof data.emailVerifiedStatus === 'boolean' ? data.emailVerifiedStatus : undefined,
          authProvider: typeof data.authProvider === 'string' ? data.authProvider : undefined,
        };
      });

      const emailResults = await Promise.allSettled(
        baseUsers.map((u) => getDoc(doc(db, 'users', u.uid, 'private', 'info')))
      );

      return baseUsers.map((u, idx) => {
        const res = emailResults[idx];
        if (res.status === 'fulfilled' && res.value.exists()) {
          const emailVal = res.value.data()?.email;
          if (typeof emailVal === 'string') {
            return { ...u, email: emailVal };
          }
        }
        return u;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  },

  async getUserPrivateEmail(targetUid: string): Promise<string | null> {
    try {
      const snap = await getDoc(doc(db, 'users', targetUid, 'private', 'info'));
      if (!snap.exists()) return null;
      const email = snap.data()?.email;
      return typeof email === 'string' ? email : null;
    } catch {
      return null;
    }
  },

  async listTargetTeachers(
    role: UserRole,
    currentUid: string,
    currentDisplayName: string
  ): Promise<UserAccountRecord[]> {
    const fallbackSelf: UserAccountRecord = {
      uid: currentUid,
      displayName: currentDisplayName,
      role,
      assignedClasses: [],
      isActive: true,
    };
    if (!isLeadershipRole(role)) {
      return [fallbackSelf];
    }
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid ?? d.id),
            displayName: String(data.displayName ?? 'Pengguna'),
            role: (data.role as UserRole) ?? 'Guru',
            teacherId: typeof data.teacherId === 'string' ? data.teacherId : undefined,
            assignedClasses: Array.isArray(data.assignedClasses) ? data.assignedClasses : [],
            isActive: data.isActive === true,
          };
        })
        .filter((u) => u.isActive);
      return list.length > 0 ? list : [fallbackSelf];
    } catch {
      return [fallbackSelf];
    }
  },

  async adminCreateUserAccount(payload: {
    displayName: string;
    email: string;
    password: string;
    role: UserRole;
    assignedClasses: string[];
  }): Promise<UserAccountRecord> {
    const safeName = clampStr(payload.displayName, 100, 'Pengguna Baru');
    const safeEmail = clampStr(payload.email, 160).toLowerCase();
    const safeClasses = payload.assignedClasses
      .map((c) => clampStr(c, 32))
      .filter(Boolean)
      .slice(0, 12);

    const secondaryAuth = getProvisioningAuth();
    let createdUser: import('firebase/auth').User | null = null;
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, safeEmail, payload.password);
      createdUser = cred.user;
      await updateProfile(createdUser, { displayName: safeName });

      const createdUid = createdUser.uid;
      const userPath = `users/${createdUid}`;
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', createdUid), {
          uid: createdUid,
          displayName: safeName,
          role: payload.role,
          teacherId: createdUid,
          assignedClasses: safeClasses,
          isActive: true,
          emailVerifiedStatus: false,
          authProvider: 'password',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', createdUid, 'private', 'info'), {
          email: safeEmail,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (firestoreError) {
        await deleteUser(createdUser).catch(() => undefined);
        handleFirestoreError(firestoreError, OperationType.CREATE, userPath);
      }

      try {
        await sendEmailVerification(createdUser);
      } catch {
        // Best-effort verification trigger; user can also request resend upon sign-in.
      }

      return {
        uid: createdUid,
        displayName: safeName,
        email: safeEmail,
        role: payload.role,
        teacherId: createdUid,
        assignedClasses: safeClasses,
        isActive: true,
        emailVerifiedStatus: false,
        authProvider: 'password',
      };
    } finally {
      await signOut(secondaryAuth).catch(() => undefined);
    }
  },

  async adminLinkExistingAuthUid(payload: {
    uid: string;
    displayName: string;
    email: string;
    role: UserRole;
    assignedClasses: string[];
    isActive: boolean;
  }): Promise<UserAccountRecord> {
    const cleanUid = clampStr(payload.uid, 128).replace(/[^a-zA-Z0-9_-]/g, '');
    const safeName = clampStr(payload.displayName, 100, 'Pengguna');
    const safeEmail = clampStr(payload.email, 160).toLowerCase();
    const safeClasses = payload.assignedClasses
      .map((c) => clampStr(c, 32))
      .filter(Boolean)
      .slice(0, 12);

    const userRef = doc(db, 'users', cleanUid);
    const privateRef = doc(db, 'users', cleanUid, 'private', 'info');
    try {
      const existingSnap = await getDoc(userRef);
      const batch = writeBatch(db);
      if (existingSnap.exists()) {
        batch.update(userRef, {
          displayName: safeName,
          role: payload.role,
          assignedClasses: safeClasses,
          isActive: payload.isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(userRef, {
          uid: cleanUid,
          displayName: safeName,
          role: payload.role,
          teacherId: cleanUid,
          assignedClasses: safeClasses,
          isActive: payload.isActive,
          emailVerifiedStatus: true,
          authProvider: 'linked-manual',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(privateRef, {
        email: safeEmail,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      return {
        uid: cleanUid,
        displayName: safeName,
        email: safeEmail,
        role: payload.role,
        teacherId: cleanUid,
        assignedClasses: safeClasses,
        isActive: payload.isActive,
        emailVerifiedStatus: true,
        authProvider: 'linked-manual',
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${cleanUid}`);
    }
  },

  async adminUpdateUserAccount(
    targetUid: string,
    payload: {
      displayName: string;
      role: UserRole;
      isActive: boolean;
      assignedClasses: string[];
    }
  ): Promise<void> {
    const path = `users/${targetUid}`;
    const safeClasses = payload.assignedClasses
      .map((c) => clampStr(c, 32))
      .filter(Boolean)
      .slice(0, 12);
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        displayName: clampStr(payload.displayName, 100, 'Pengguna'),
        role: payload.role,
        isActive: payload.isActive,
        assignedClasses: safeClasses,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async updateUserRole(targetUid: string, role: UserRole, isActive: boolean): Promise<void> {
    const path = `users/${targetUid}`;
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        role,
        isActive,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // ---------------- Demo Seed Sentinel ----------------
  async isDemoSeeded(): Promise<boolean> {
    try {
      const snap = await getDoc(doc(db, 'curriculum_meta', 'demo_seed'));
      return snap.exists();
    } catch {
      return false;
    }
  },

  async seedDemoData(uid: string, displayName: string): Promise<void> {
    try {
      const sentinelRef = doc(db, 'curriculum_meta', 'demo_seed');
      const existingSentinel = await getDoc(sentinelRef);
      if (existingSentinel.exists()) return;

      const guruName = ensureDemoLabel(displayName, 120);
      const batch = writeBatch(db);
      const now = serverTimestamp();

      batch.set(doc(db, 'academic_years', 'tp-2026-2027'), {
        tahunPelajaran: '2026/2027',
        semester: 'Ganjil',
        isActive: true,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'classes', 'cls-4a'), {
        namaKelas: 'Kelas 4A',
        tingkat: 4,
        rombel: '4A',
        waliKelasUid: uid,
        waliKelasNama: guruName,
        tahunAjaranId: 'tp-2026-2027',
        tahunPelajaran: '2026/2027',
        kapasitas: 28,
        statusKelas: 'Aktif',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'classes', 'cls-6a'), {
        namaKelas: 'Kelas 6A',
        tingkat: 6,
        rombel: '6A',
        waliKelasUid: uid,
        waliKelasNama: guruName,
        tahunAjaranId: 'tp-2026-2027',
        tahunPelajaran: '2026/2027',
        kapasitas: 28,
        statusKelas: 'Aktif',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'subjects', 'sub-mtk'), {
        kodeMapel: 'MTK-04',
        namaMapel: 'Matematika',
        kategori: 'Umum',
        kkm: 75,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'subjects', 'sub-thf'), {
        kodeMapel: 'THF-01',
        namaMapel: "Tahfidz Al-Qur'an",
        kategori: 'Qurani',
        kkm: 80,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'teachers', 'tchr-demo-01'), {
        ownerUid: uid,
        nipDemo: 'DEMO-G001',
        nama: guruName,
        jenisKelamin: 'L',
        alamat: 'Cirebon (Data Simulasi)',
        nomorTelepon: '0800-0000-0001',
        email: 'guru-demo@sdiqu.demo',
        jabatan: 'Guru Kelas & Tahfidz',
        tugasTambahan: 'Koordinator Halaqah',
        mapelUtama: 'Matematika',
        kelasAmpu: 'Kelas 4A, 6A',
        statusKepegawaian: 'Tetap Yayasan',
        statusAktif: true,
        kelengkapanBerkas: 80,
        berkasWajib: {
          skMengajar: true,
          protaPromes: true,
          modulAjar: true,
          jurnalHarian: true,
          daftarNilai: false,
        },
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'students', 'stu-demo-01'), {
        nisDemo: 'DEMO-260401',
        nisnDemo: '0014560401',
        namaSantri: 'Santri Demo 01 (Putra) [DEMO]',
        classId: 'cls-4a',
        kelasNama: 'Kelas 4A',
        jenisKelamin: 'L',
        tempatLahir: 'Cirebon',
        tanggalLahir: '2016-05-10',
        alamat: 'Komplek Al-Bahjah Sendang [DEMO]',
        namaOrtu: 'Wali Santri Demo 01 [DEMO]',
        pekerjaanOrtu: 'Wiraswasta',
        kontakOrtu: '0800-0000-0401',
        waliKelasUid: uid,
        statusAktif: true,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'daily_journals', 'jrn-demo-01'), {
        ownerUid: uid,
        tanggal: '2026-12-12',
        classId: 'cls-4a',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        guru: guruName,
        jamKe: '1–2',
        materiPokok: 'Operasi Pecahan Senilai [DEMO]',
        kegiatanPembelajaran: 'Apersepsi, eksplorasi kartu pecahan, latihan terbimbing, dan refleksi.',
        metode: 'Diskusi & Latihan Terbimbing',
        mediaPembelajaran: 'Alat Peraga Kartu Pecahan & Papan Tulis',
        project: 'Proyek Mini Kartu Pecahan Sehari-hari [DEMO]',
        kendala: 'Sebagian santri masih memerlukan pendampingan penyederhanaan pecahan.',
        tindakLanjut: 'Klinik berhitung 15 menit setelah jam KBM untuk kelompok bimbingan.',
        hadir: 27,
        izin: 1,
        sakit: 0,
        alpha: 0,
        status: 'Menunggu Verifikasi',
        catatan: 'Data simulasi awal Firestore [DEMO]',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'attendance_sessions', 'ses-demo-01'), {
        ownerUid: uid,
        tanggal: '2026-12-12',
        classId: 'cls-4a',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        waliKelas: guruName,
        totalHadir: 1,
        totalIzin: 0,
        totalSakit: 0,
        totalAlpha: 0,
        status: 'Terbuka',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'attendance_records', 'abs-demo-01'), {
        sessionId: 'ses-demo-01',
        ownerUid: uid,
        tanggal: '2026-12-12',
        nisDemo: 'DEMO-260401',
        namaSantri: 'Santri Demo 01 (Putra) [DEMO]',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        jenisKelamin: 'L',
        status: 'Hadir',
        keterangan: 'Tepat waktu [DEMO]',
        waliKelas: guruName,
        changeHistory: [
          {
            timestamp: '2026-12-12T07:30:00.000Z',
            actorName: guruName,
            actorUid: uid,
            fromStatus: 'Baru',
            toStatus: 'Hadir',
            note: 'Pencatatan sesi awal [DEMO]',
          },
        ],
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'assessments', 'asm-demo-01'), {
        ownerUid: uid,
        judul: 'Penilaian Sumatif Akhir Semester [DEMO]',
        jenis: 'SAS',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        tanggal: '2026-12-10',
        kkm: 75,
        status: 'Draf',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'grades', 'grd-demo-01'), {
        ownerUid: uid,
        assessmentId: 'asm-demo-01',
        nisDemo: 'DEMO-260401',
        namaSantri: 'Santri Demo 01 (Putra) [DEMO]',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        formatif: 88,
        tugas: 86,
        sts: 85,
        sas: 90,
        tahfidz: 92,
        nilaiAkhir: 88,
        predikat: 'A',
        semester: 'Ganjil 2026/2027',
        guru: guruName,
        status: 'Draf',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'schedules', 'jdw-demo-01'), {
        hari: 'Senin',
        jamKe: '1–2',
        waktu: '07.30 – 08.40',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        guru: guruName,
        teacherUid: uid,
        guruPengganti: '',
        catatanJadwal: '',
        ruang: 'R. 4A',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'learning_documents', 'doc-demo-01'), {
        ownerUid: uid,
        kode: 'ADM-2026-001',
        judul: 'Modul Ajar Matematika Fase B - Pecahan [DEMO]',
        jenis: 'Modul Ajar',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        guru: guruName,
        tahunAjaran: '2026/2027',
        diunggah: '2026-12-12',
        ukuran: '2.1 MB',
        status: 'Menunggu Verifikasi',
        catatanVerifikator: '',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'curriculum_programs', 'prg-demo-01'), {
        ownerUid: uid,
        namaProgram: "Tasmi' Kubro & Murojaah Semester Ganjil [DEMO]",
        kategori: 'Program Qurani',
        frekuensi: 'Bulanan',
        periode: 'Nov – Des 2026',
        penanggungJawab: guruName,
        targetCapaian: '85% santri tuntas target juz semesteran [DEMO]',
        progres: 78,
        status: 'Berjalan',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'monitoring_records', 'mon-demo-01'), {
        supervisorUid: uid,
        teacherUid: uid,
        guru: guruName,
        kelas: 'Kelas 4A',
        jurnalHarian: 94,
        absensi: 98,
        penilaian: 90,
        perangkatAjar: 92,
        rataRata: 94,
        status: 'Lengkap',
        tindakLanjutStatus: 'Tuntas',
        catatanSupervisor: 'Administrasi pembelajaran lengkap [DEMO]',
        terakhirDiperbarui: '2026-12-12',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'learning_modules', 'mod-demo-01'), {
        ownerUid: uid,
        kodeModul: 'MDL-MTK-04',
        judul: 'Modul Ajar Pecahan Senilai & Desimal [DEMO]',
        kategori: 'Modul Ajar',
        jenjangKelas: 'Kelas 4',
        mapel: 'Matematika',
        penyusun: guruName,
        format: 'PDF',
        tahun: '2026/2027',
        diunduh: 0,
        ukuran: '2.4 MB',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'grade6_students', 'k6-demo-01'), {
        waliKelasUid: uid,
        nisDemo: 'DEMO-210601',
        nisnDemo: '0014560001',
        namaSantri: 'Santri Kelas 6 Demo 01 [DEMO]',
        rombel: '6A',
        pembimbingTahfidz: guruName,
        targetJuz: '3 Juz',
        capaianJuz: '2,8 Juz',
        rataAkademik: 89.4,
        tryOut1: 86,
        tryOut2: 90,
        kesiapanUjian: 'Siap',
        statusBerkasIjazah: 'Lengkap',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'us_results', 'us-demo-01'), {
        waliKelasUid: uid,
        nisDemo: 'DEMO-210601',
        namaSantri: 'Santri Kelas 6 Demo 01 [DEMO]',
        rombel: '6A',
        mapel: 'Matematika',
        nilaiUs: 88,
        predikat: 'A',
        statusLulus: 'Lulus',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'tka_results', 'tka-demo-01'), {
        waliKelasUid: uid,
        nisDemo: 'DEMO-210601',
        namaSantri: 'Santri Kelas 6 Demo 01 [DEMO]',
        rombel: '6A',
        paketTka: 'Try Out Nasional II [DEMO]',
        literasi: 86,
        numerasi: 90,
        sains: 88,
        nilaiTotal: 264,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'graduate_records', 'grad-demo-01'), {
        waliKelasUid: uid,
        nisDemo: 'DEMO-210601',
        namaSantri: 'Santri Kelas 6 Demo 01 [DEMO]',
        rombel: '6A',
        tahunLulus: '2026/2027',
        capaianAkhirTahfidz: '3 Juz',
        statusKelulusan: 'Proses Sidang',
        tujuanLanjutan: 'SMP Islam Qurani Al-Bahjah [DEMO]',
        statusMelanjutkan: 'Proses Pendaftaran',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'diploma_records', 'dip-demo-01'), {
        waliKelasUid: uid,
        nisDemo: 'DEMO-210601',
        namaSantri: 'Santri Kelas 6 Demo 01 [DEMO]',
        rombel: '6A',
        nomorIjazahDemo: 'IJZ-DEMO-2027-001',
        statusVerifikasi: 'Lengkap',
        tanggalTerbit: '2027-06-15',
        statusPengambilan: 'Belum Diambil',
        tanggalAmbil: '',
        pengambil: '',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'reports', 'lap-demo-01'), {
        ownerUid: uid,
        kode: 'LAP-JRN-2612',
        judul: 'Rekapitulasi Jurnal Harian Pembelajaran [DEMO]',
        kategori: 'Jurnal',
        periode: 'Desember 2026',
        format: 'PDF',
        status: 'Siap Unduh',
        terakhirDibuat: '2026-12-12',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(sentinelRef, {
        seededByUid: uid,
        seededAt: now,
        mode: 'DEMO',
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'curriculum_meta/demo_seed');
    }
  },

  // ---------------- Dashboard Summary ----------------
  async getDashboardSummary(role: UserRole, uid: string): Promise<DashboardSummary> {
    const [teachers, students, classes, journals, attendance, docs, programs] = await Promise.all([
      scopedList<AdminGuruRecord>('teachers', role, uid, 'ownerUid', 60),
      scopedList<StudentMasterItem>('students', role, uid, 'waliKelasUid', 200),
      scopedList<SchoolClassItem>('classes', role, uid, 'waliKelasUid', 40),
      scopedList<JurnalEntry>('daily_journals', role, uid, 'ownerUid', 60),
      scopedList<AbsensiRecord>('attendance_records', role, uid, 'ownerUid', 120),
      scopedList<AdminPembelajaranDoc>('learning_documents', role, uid, 'ownerUid', 60),
      scopedList<ProgramKurikulumItem>('curriculum_programs', role, uid, null, 30),
    ]);

    const activeTeachers = teachers.filter((t) => t.statusAktif !== false).length;
    const activeStudents = students.filter((s) => s.statusAktif !== false);
    const putra = activeStudents.filter((s) => s.jenisKelamin === 'L').length;
    const putri = activeStudents.filter((s) => s.jenisKelamin === 'P').length;
    const hadirCount = attendance.filter((a) => a.status === 'Hadir').length;
    const hadirPersen = attendance.length > 0 ? Number(((hadirCount / attendance.length) * 100).toFixed(1)) : 0;
    const terkumpulCount = docs.filter(
      (d) => d.status === 'Disetujui' || d.status === 'Menunggu Verifikasi'
    ).length;

    return {
      tahunPelajaran: '2026/2027',
      semester: 'Ganjil',
      isDemo: true,
      stats: {
        totalGuru: teachers.length,
        guruAktif: activeTeachers,
        totalSantri: activeStudents.length,
        santriPutra: putra,
        santriPutri: putri,
        totalKelas: classes.filter((c) => c.statusKelas !== 'Arsip').length,
        totalJurnalBulanIni: journals.length,
        targetJurnalBulanIni: Math.max(journals.length, 10),
        rataKehadiranPersen: hadirPersen,
        administrasiTerkumpul: terkumpulCount,
        administrasiTotal: Math.max(docs.length, 1),
      },
      agendaKurikulum: programs.slice(0, 4).map((p, idx) => ({
        id: p.id || `ag-${idx}`,
        tanggal: p.periode,
        judul: p.namaProgram,
        unit: p.kategori,
        penanggungJawab: p.penanggungJawab,
        status: p.status === 'Selesai' ? 'Selesai' : p.status === 'Berjalan' ? 'Berlangsung' : 'Terjadwal',
      })),
      aktivitasMingguan: [
        { label: 'Sen', jurnal: journals.length, kehadiran: hadirPersen || 96, target: Math.max(journals.length, 5) },
        { label: 'Sel', jurnal: Math.max(1, journals.length), kehadiran: hadirPersen || 95, target: Math.max(journals.length, 5) },
        { label: 'Rab', jurnal: journals.length, kehadiran: hadirPersen || 97, target: Math.max(journals.length, 5) },
        { label: 'Kam', jurnal: journals.length, kehadiran: hadirPersen || 96, target: Math.max(journals.length, 5) },
        { label: 'Jum', jurnal: Math.max(0, journals.length - 1), kehadiran: hadirPersen || 96, target: Math.max(journals.length, 4) },
      ],
      aktivitasBulanan: [
        { label: 'Jul', jurnal: 4, kehadiran: 95, target: 6 },
        { label: 'Agu', jurnal: 5, kehadiran: 96, target: 6 },
        { label: 'Sep', jurnal: 5, kehadiran: 97, target: 6 },
        { label: 'Okt', jurnal: 6, kehadiran: 96, target: 6 },
        { label: 'Nov', jurnal: 6, kehadiran: 97, target: 6 },
        { label: 'Des', jurnal: journals.length, kehadiran: hadirPersen || 96, target: Math.max(journals.length, 6) },
      ],
      ringkasanKelas: classes.map((c) => {
        const classStudents = activeStudents.filter(
          (s) => s.classId === c.id || s.kelasNama === c.namaKelas
        ).length;
        const classJournals = journals.filter((j) => j.kelas === c.namaKelas).length;
        const classDocs = docs.filter((d) => d.kelas === c.namaKelas);
        const approvedDocs = classDocs.filter((d) => d.status === 'Disetujui').length;
        return {
          kelas: c.namaKelas,
          jumlahSantri: classStudents,
          kehadiranPersen: hadirPersen,
          jurnalMasuk: classJournals,
          progresAdminPersen: classDocs.length > 0 ? Math.round((approvedDocs / classDocs.length) * 100) : 0,
        };
      }),
      pengumpulanTerbaru: docs.slice(0, 5).map((d) => ({
        id: d.id,
        guru: d.guru,
        dokumen: d.judul,
        kelas: d.kelas,
        waktu: d.diunggah,
        status: d.status === 'Disetujui' ? 'Terkumpul' : d.status === 'Perlu Revisi' ? 'Perlu Revisi' : 'Menunggu Verifikasi',
      })),
    };
  },

  // ---------------- Tahap 4: Academic Years, Classes, Students, Teachers ----------------
  listAcademicYears: (role: UserRole, uid: string) =>
    scopedList<AcademicYearItem>('academic_years', role, uid, null, 20),

  async createAcademicYear(payload: Partial<AcademicYearItem>): Promise<AcademicYearItem> {
    const id = makeSafeId('tp');
    const docData = {
      tahunPelajaran: clampStr(payload.tahunPelajaran, 32, '2026/2027'),
      semester: (payload.semester === 'Genap' ? 'Genap' : 'Ganjil') as 'Ganjil' | 'Genap',
      isActive: Boolean(payload.isActive),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'academic_years', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `academic_years/${id}`);
    }
  },

  async updateAcademicYearActive(id: string, isActive: boolean): Promise<void> {
    try {
      await updateDoc(doc(db, 'academic_years', id), {
        isActive,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `academic_years/${id}`);
    }
  },

  listClasses: (role: UserRole, uid: string) =>
    scopedList<SchoolClassItem>('classes', role, uid, 'waliKelasUid', 50),

  async createSchoolClass(uid: string, payload: Partial<SchoolClassItem>): Promise<SchoolClassItem> {
    const id = makeSafeId('cls');
    const targetWaliUid =
      clampStr(payload.waliKelasUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid;
    const docData = {
      namaKelas: clampStr(payload.namaKelas, 40, 'Kelas 1A'),
      tingkat: clampNum(payload.tingkat, 1, 6, 1),
      rombel: clampStr(payload.rombel, 16, '1A'),
      waliKelasUid: targetWaliUid,
      waliKelasNama: clampStr(payload.waliKelasNama, 120, 'Wali Kelas'),
      tahunAjaranId: clampStr(payload.tahunAjaranId, 64, 'tp-2026-2027'),
      tahunPelajaran: clampStr(payload.tahunPelajaran, 32, '2026/2027'),
      kapasitas: clampNum(payload.kapasitas, 1, 60, 28),
      statusKelas: (payload.statusKelas === 'Arsip' ? 'Arsip' : 'Aktif') as 'Aktif' | 'Arsip',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'classes', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `classes/${id}`);
    }
  },

  async updateSchoolClass(id: string, payload: Partial<SchoolClassItem>): Promise<void> {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.namaKelas === 'string') patch.namaKelas = clampStr(payload.namaKelas, 40);
    if (typeof payload.tingkat === 'number') patch.tingkat = clampNum(payload.tingkat, 1, 6, 1);
    if (typeof payload.rombel === 'string') patch.rombel = clampStr(payload.rombel, 16);
    if (typeof payload.waliKelasUid === 'string') {
      patch.waliKelasUid = clampStr(payload.waliKelasUid, 128).replace(/[^a-zA-Z0-9_-]/g, '');
    }
    if (typeof payload.waliKelasNama === 'string') {
      patch.waliKelasNama = clampStr(payload.waliKelasNama, 120);
    }
    if (typeof payload.tahunAjaranId === 'string') {
      patch.tahunAjaranId = clampStr(payload.tahunAjaranId, 64);
    }
    if (typeof payload.tahunPelajaran === 'string') {
      patch.tahunPelajaran = clampStr(payload.tahunPelajaran, 32);
    }
    if (typeof payload.kapasitas === 'number') patch.kapasitas = clampNum(payload.kapasitas, 1, 60, 28);
    if (payload.statusKelas === 'Aktif' || payload.statusKelas === 'Arsip') {
      patch.statusKelas = payload.statusKelas;
    }

    try {
      await updateDoc(doc(db, 'classes', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `classes/${id}`);
    }
  },

  listStudents: (role: UserRole, uid: string) =>
    scopedList<StudentMasterItem>('students', role, uid, 'waliKelasUid', 200),

  async assertUniqueStudentIdentifiers(
    nisDemo: string,
    nisnDemo?: string,
    excludeId?: string
  ): Promise<void> {
    const nisClean = nisDemo.trim();
    if (nisClean) {
      const nisSnap = await getDocs(
        query(collection(db, 'students'), where('nisDemo', '==', nisClean), limit(5))
      );
      if (nisSnap.docs.some((d) => d.id !== excludeId)) {
        throw new Error(`NIS "${nisClean}" sudah digunakan oleh santri lain.`);
      }
    }
    const nisnClean = (nisnDemo ?? '').trim();
    if (nisnClean) {
      const nisnSnap = await getDocs(
        query(collection(db, 'students'), where('nisnDemo', '==', nisnClean), limit(5))
      );
      if (nisnSnap.docs.some((d) => d.id !== excludeId)) {
        throw new Error(`NISN "${nisnClean}" sudah digunakan oleh santri lain.`);
      }
    }
  },

  async createStudent(uid: string, payload: Partial<StudentMasterItem>): Promise<StudentMasterItem> {
    const id = makeSafeId('stu');
    const nisDemo = clampStr(payload.nisDemo, 40, `DEMO-${Date.now().toString().slice(-6)}`);
    const nisnDemo = clampStr(payload.nisnDemo, 40, '');
    await this.assertUniqueStudentIdentifiers(nisDemo, nisnDemo);

    const targetWaliUid =
      clampStr(payload.waliKelasUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid;
    const classId =
      clampStr(payload.classId, 128, 'cls-4a').replace(/[^a-zA-Z0-9_-]/g, '') || 'cls-4a';

    const docData = {
      nisDemo,
      nisnDemo,
      namaSantri: clampStr(payload.namaSantri, 120, 'Santri Baru [DEMO]'),
      classId,
      kelasNama: clampStr(payload.kelasNama, 40, 'Kelas 4A'),
      jenisKelamin: (payload.jenisKelamin === 'P' ? 'P' : 'L') as 'L' | 'P',
      tempatLahir: clampStr(payload.tempatLahir, 80, ''),
      tanggalLahir: clampStr(payload.tanggalLahir, 32, ''),
      alamat: clampStr(payload.alamat, 240, ''),
      namaOrtu: clampStr(payload.namaOrtu, 120, ''),
      pekerjaanOrtu: clampStr(payload.pekerjaanOrtu, 80, ''),
      kontakOrtu: clampStr(payload.kontakOrtu, 40, ''),
      waliKelasUid: targetWaliUid,
      statusAktif: payload.statusAktif ?? true,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'students', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `students/${id}`);
    }
  },

  async updateStudent(id: string, payload: Partial<StudentMasterItem>): Promise<void> {
    if (typeof payload.nisDemo === 'string' || typeof payload.nisnDemo === 'string') {
      await this.assertUniqueStudentIdentifiers(
        payload.nisDemo ?? '',
        payload.nisnDemo,
        id
      );
    }

    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.nisDemo === 'string') patch.nisDemo = clampStr(payload.nisDemo, 40);
    if (typeof payload.nisnDemo === 'string') patch.nisnDemo = clampStr(payload.nisnDemo, 40);
    if (typeof payload.namaSantri === 'string') patch.namaSantri = clampStr(payload.namaSantri, 120);
    if (typeof payload.classId === 'string') {
      patch.classId = clampStr(payload.classId, 128).replace(/[^a-zA-Z0-9_-]/g, '');
    }
    if (typeof payload.kelasNama === 'string') patch.kelasNama = clampStr(payload.kelasNama, 40);
    if (payload.jenisKelamin === 'L' || payload.jenisKelamin === 'P') {
      patch.jenisKelamin = payload.jenisKelamin;
    }
    if (typeof payload.tempatLahir === 'string') patch.tempatLahir = clampStr(payload.tempatLahir, 80);
    if (typeof payload.tanggalLahir === 'string') patch.tanggalLahir = clampStr(payload.tanggalLahir, 32);
    if (typeof payload.alamat === 'string') patch.alamat = clampStr(payload.alamat, 240);
    if (typeof payload.namaOrtu === 'string') patch.namaOrtu = clampStr(payload.namaOrtu, 120);
    if (typeof payload.pekerjaanOrtu === 'string') {
      patch.pekerjaanOrtu = clampStr(payload.pekerjaanOrtu, 80);
    }
    if (typeof payload.kontakOrtu === 'string') patch.kontakOrtu = clampStr(payload.kontakOrtu, 40);
    if (typeof payload.waliKelasUid === 'string') {
      patch.waliKelasUid = clampStr(payload.waliKelasUid, 128).replace(/[^a-zA-Z0-9_-]/g, '');
    }
    if (typeof payload.statusAktif === 'boolean') patch.statusAktif = payload.statusAktif;

    try {
      await updateDoc(doc(db, 'students', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `students/${id}`);
    }
  },

  listAdminGuru: (role: UserRole, uid: string) =>
    scopedList<AdminGuruRecord>('teachers', role, uid, 'ownerUid', 80),

  async createAdminGuru(uid: string, payload: Partial<AdminGuruRecord>): Promise<AdminGuruRecord> {
    const id = makeSafeId('tchr');
    const targetOwnerUid =
      clampStr(payload.ownerUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid;
    const berkasWajib = payload.berkasWajib ?? {
      skMengajar: true,
      protaPromes: true,
      modulAjar: false,
      jurnalHarian: true,
      daftarNilai: false,
    };
    const nipDemo = clampStr(payload.nipDemo || payload.nip, 40, `DEMO-G${Date.now().toString().slice(-4)}`);
    const docData = {
      ownerUid: targetOwnerUid,
      nipDemo,
      nama: clampStr(payload.nama, 120, 'Guru Baru'),
      jenisKelamin: (payload.jenisKelamin === 'P' ? 'P' : 'L') as 'L' | 'P',
      alamat: clampStr(payload.alamat, 240, ''),
      nomorTelepon: clampStr(payload.nomorTelepon, 40, ''),
      email: clampStr(payload.email, 160, ''),
      jabatan: clampStr(payload.jabatan, 80, 'Guru Kelas'),
      tugasTambahan: clampStr(payload.tugasTambahan, 120, ''),
      mapelUtama: clampStr(payload.mapelUtama, 80, 'Matematika'),
      kelasAmpu: clampStr(payload.kelasAmpu, 80, 'Kelas 4A'),
      statusKepegawaian: (payload.statusKepegawaian ?? 'Tetap Yayasan') as AdminGuruRecord['statusKepegawaian'],
      statusAktif: payload.statusAktif ?? true,
      kelengkapanBerkas: calcBerkasPercent(berkasWajib),
      berkasWajib,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'teachers', id), docData);
      return { id, ...docData, nip: docData.nipDemo };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `teachers/${id}`);
    }
  },

  async updateAdminGuru(id: string, payload: Partial<AdminGuruRecord>): Promise<void> {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.nipDemo === 'string') patch.nipDemo = clampStr(payload.nipDemo, 40);
    if (typeof payload.nama === 'string') patch.nama = clampStr(payload.nama, 120);
    if (payload.jenisKelamin === 'L' || payload.jenisKelamin === 'P') {
      patch.jenisKelamin = payload.jenisKelamin;
    }
    if (typeof payload.alamat === 'string') patch.alamat = clampStr(payload.alamat, 240);
    if (typeof payload.nomorTelepon === 'string') patch.nomorTelepon = clampStr(payload.nomorTelepon, 40);
    if (typeof payload.email === 'string') patch.email = clampStr(payload.email, 160);
    if (typeof payload.jabatan === 'string') patch.jabatan = clampStr(payload.jabatan, 80);
    if (typeof payload.tugasTambahan === 'string') patch.tugasTambahan = clampStr(payload.tugasTambahan, 120);
    if (typeof payload.mapelUtama === 'string') patch.mapelUtama = clampStr(payload.mapelUtama, 80);
    if (typeof payload.kelasAmpu === 'string') patch.kelasAmpu = clampStr(payload.kelasAmpu, 80);
    if (
      payload.statusKepegawaian === 'Tetap Yayasan' ||
      payload.statusKepegawaian === 'Kontrak' ||
      payload.statusKepegawaian === 'Tahfidz'
    ) {
      patch.statusKepegawaian = payload.statusKepegawaian;
    }
    if (typeof payload.statusAktif === 'boolean') patch.statusAktif = payload.statusAktif;
    if (payload.berkasWajib) {
      patch.berkasWajib = payload.berkasWajib;
      patch.kelengkapanBerkas = calcBerkasPercent(payload.berkasWajib);
    }

    try {
      await updateDoc(doc(db, 'teachers', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `teachers/${id}`);
    }
  },

  // ---------------- Tahap 5.1: Daily Journals ----------------
  listJurnal: (role: UserRole, uid: string) =>
    scopedList<JurnalEntry>('daily_journals', role, uid, 'ownerUid', 100),

  async createJurnal(uid: string, payload: Partial<JurnalEntry>): Promise<JurnalEntry> {
    const id = makeSafeId('jrn');
    const path = `daily_journals/${id}`;
    const docData = {
      ownerUid: uid,
      tanggal: clampStr(payload.tanggal, 32, new Date().toISOString().slice(0, 10)),
      classId: clampStr(payload.kelas, 128, 'cls-4a').toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
      kelas: clampStr(payload.kelas, 40, 'Kelas 4A'),
      mapel: clampStr(payload.mapel, 80, 'Matematika'),
      guru: clampStr(payload.guru, 120, 'Guru'),
      jamKe: clampStr(payload.jamKe, 24, '1–2'),
      materiPokok: clampStr(payload.materiPokok, 240, 'Materi KBM'),
      kegiatanPembelajaran: clampStr(payload.kegiatanPembelajaran, 600, ''),
      metode: clampStr(payload.metode, 160, 'Diskusi & Latihan Terbimbing'),
      mediaPembelajaran: clampStr(payload.mediaPembelajaran, 160, 'Papan Tulis & LKPD'),
      project: clampStr(payload.project, 200, 'Pembelajaran Reguler (Non-Proyek)'),
      kendala: clampStr(payload.kendala, 400, ''),
      tindakLanjut: clampStr(payload.tindakLanjut, 400, ''),
      hadir: clampNum(payload.hadir, 0, 60, 0),
      izin: clampNum(payload.izin, 0, 60, 0),
      sakit: clampNum(payload.sakit, 0, 60, 0),
      alpha: clampNum(payload.alpha, 0, 60, 0),
      status: 'Menunggu Verifikasi' as const,
      catatan: clampStr(payload.catatan, 400, ''),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'daily_journals', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateJurnal(id: string, payload: Partial<JurnalEntry>): Promise<void> {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.tanggal === 'string') patch.tanggal = clampStr(payload.tanggal, 32);
    if (typeof payload.kelas === 'string') {
      patch.kelas = clampStr(payload.kelas, 40);
      patch.classId = clampStr(payload.kelas, 128).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    }
    if (typeof payload.mapel === 'string') patch.mapel = clampStr(payload.mapel, 80);
    if (typeof payload.jamKe === 'string') patch.jamKe = clampStr(payload.jamKe, 24);
    if (typeof payload.materiPokok === 'string') patch.materiPokok = clampStr(payload.materiPokok, 240);
    if (typeof payload.kegiatanPembelajaran === 'string') {
      patch.kegiatanPembelajaran = clampStr(payload.kegiatanPembelajaran, 600);
    }
    if (typeof payload.metode === 'string') patch.metode = clampStr(payload.metode, 160);
    if (typeof payload.mediaPembelajaran === 'string') {
      patch.mediaPembelajaran = clampStr(payload.mediaPembelajaran, 160);
    }
    if (typeof payload.project === 'string') patch.project = clampStr(payload.project, 200);
    if (typeof payload.kendala === 'string') patch.kendala = clampStr(payload.kendala, 400);
    if (typeof payload.tindakLanjut === 'string') patch.tindakLanjut = clampStr(payload.tindakLanjut, 400);
    if (typeof payload.hadir === 'number') patch.hadir = clampNum(payload.hadir, 0, 60, 0);
    if (typeof payload.izin === 'number') patch.izin = clampNum(payload.izin, 0, 60, 0);
    if (typeof payload.sakit === 'number') patch.sakit = clampNum(payload.sakit, 0, 60, 0);
    if (typeof payload.alpha === 'number') patch.alpha = clampNum(payload.alpha, 0, 60, 0);
    if (typeof payload.catatan === 'string') patch.catatan = clampStr(payload.catatan, 400);

    try {
      await updateDoc(doc(db, 'daily_journals', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `daily_journals/${id}`);
    }
  },

  async updateJurnalStatus(
    id: string,
    verifierUid: string,
    status: JurnalEntry['status'],
    catatan?: string
  ): Promise<void> {
    const path = `daily_journals/${id}`;
    const patch: Record<string, unknown> = {
      status,
      verifiedByUid: verifierUid,
      updatedAt: serverTimestamp(),
    };
    if (typeof catatan === 'string') {
      patch.catatan = clampStr(catatan, 400);
    }
    try {
      await updateDoc(doc(db, 'daily_journals', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteJurnal(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'daily_journals', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `daily_journals/${id}`);
    }
  },

  // ---------------- Tahap 5.2: Attendance Sessions & Records ----------------
  listAttendanceSessions: (role: UserRole, uid: string) =>
    scopedList<AttendanceSessionItem>('attendance_sessions', role, uid, 'ownerUid', 60),

  listAbsensi: (role: UserRole, uid: string) =>
    scopedList<AbsensiRecord>('attendance_records', role, uid, 'ownerUid', 200),

  async createAbsensi(uid: string, payload: Partial<AbsensiRecord>): Promise<AbsensiRecord> {
    const id = makeSafeId('abs');
    const tanggal = clampStr(payload.tanggal, 32, new Date().toISOString().slice(0, 10));
    const kelas = clampStr(payload.kelas, 40, 'Kelas 4A');
    const mapel = clampStr(payload.mapel, 80, 'Harian / Wali Kelas');
    const mapelSlug = mapel.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'umum';
    const sessionId =
      payload.sessionId ||
      `ses-${tanggal}-${kelas}-${mapelSlug}-${uid.slice(0, 8)}`.replace(/[^a-zA-Z0-9_-]/g, '-');
    const status = (payload.status ?? 'Hadir') as AbsensiRecord['status'];
    const waliKelas = clampStr(payload.waliKelas, 120, 'Wali Kelas');
    const initialHistory: AttendanceChangeLog[] = [
      {
        timestamp: new Date().toISOString(),
        actorName: waliKelas,
        actorUid: uid,
        fromStatus: 'Baru',
        toStatus: status,
        note: clampStr(payload.keterangan, 120, 'Dicatat'),
      },
    ];

    const recordData = {
      sessionId,
      ownerUid: uid,
      tanggal,
      nisDemo: clampStr(payload.nisDemo || payload.nis, 40, `DEMO-${Date.now().toString().slice(-6)}`),
      namaSantri: clampStr(payload.namaSantri, 120, 'Santri'),
      kelas,
      mapel,
      jenisKelamin: payload.jenisKelamin === 'P' ? ('P' as const) : ('L' as const),
      status,
      keterangan: clampStr(payload.keterangan, 240, 'Dicatat manual'),
      waliKelas,
      changeHistory: initialHistory,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      const sessionRef = doc(db, 'attendance_sessions', sessionId);
      const sessionSnap = await getDoc(sessionRef);
      if (!sessionSnap.exists()) {
        batch.set(sessionRef, {
          ownerUid: uid,
          tanggal,
          classId: kelas.toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
          kelas,
          mapel,
          waliKelas,
          totalHadir: status === 'Hadir' ? 1 : 0,
          totalIzin: status === 'Izin' ? 1 : 0,
          totalSakit: status === 'Sakit' ? 1 : 0,
          totalAlpha: status === 'Alpha' ? 1 : 0,
          status: 'Terbuka',
          isDemo: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const sData = sessionSnap.data();
        if (sData.status === 'Terkunci') {
          throw new Error('Sesi absensi untuk tanggal dan kelas/mapel ini sudah dikunci.');
        }
        batch.update(sessionRef, {
          totalHadir: Number(sData.totalHadir ?? 0) + (status === 'Hadir' ? 1 : 0),
          totalIzin: Number(sData.totalIzin ?? 0) + (status === 'Izin' ? 1 : 0),
          totalSakit: Number(sData.totalSakit ?? 0) + (status === 'Sakit' ? 1 : 0),
          totalAlpha: Number(sData.totalAlpha ?? 0) + (status === 'Alpha' ? 1 : 0),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'attendance_records', id), recordData);
      await batch.commit();
      return { id, ...recordData, nis: recordData.nisDemo };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `attendance_records/${id}`);
    }
  },

  async updateAbsensi(
    id: string,
    status: AbsensiRecord['status'],
    keterangan?: string,
    actor?: { uid: string; name: string }
  ): Promise<AttendanceChangeLog[]> {
    const path = `attendance_records/${id}`;
    try {
      const existingSnap = await getDoc(doc(db, 'attendance_records', id));
      const existingData = existingSnap.exists() ? existingSnap.data() : null;
      const prevStatus = existingData?.status ? String(existingData.status) : 'Belum Tercatat';
      const prevHistory: AttendanceChangeLog[] = Array.isArray(existingData?.changeHistory)
        ? existingData.changeHistory
        : [];
      const nextHistory: AttendanceChangeLog[] = [
        ...prevHistory.slice(-19),
        {
          timestamp: new Date().toISOString(),
          actorName: actor?.name || 'Pengguna',
          actorUid: actor?.uid || '',
          fromStatus: prevStatus,
          toStatus: status,
          note: keterangan ? clampStr(keterangan, 120) : 'Pembaruan status kehadiran',
        },
      ];

      const updatePayload: Record<string, unknown> = {
        status,
        changeHistory: nextHistory,
        updatedAt: serverTimestamp(),
      };
      if (typeof keterangan === 'string') {
        updatePayload.keterangan = clampStr(keterangan, 240);
      }
      await updateDoc(doc(db, 'attendance_records', id), updatePayload);
      return nextHistory;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async toggleAttendanceSessionLock(
    sessionId: string,
    nextStatus: 'Terbuka' | 'Terkunci'
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'attendance_sessions', sessionId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `attendance_sessions/${sessionId}`);
    }
  },

  // ---------------- Tahap 5.3: Grades & Assessments ----------------
  listAssessments: (role: UserRole, uid: string) =>
    scopedList<AssessmentItem>('assessments', role, uid, 'ownerUid', 80),

  async createAssessment(uid: string, payload: Partial<AssessmentItem>): Promise<AssessmentItem> {
    const id = makeSafeId('asm');
    const docData = {
      ownerUid: uid,
      judul: clampStr(payload.judul, 160, 'Instrumen Penilaian'),
      jenis: (payload.jenis ?? 'Formatif') as AssessmentItem['jenis'],
      kelas: clampStr(payload.kelas, 40, 'Kelas 4A'),
      mapel: clampStr(payload.mapel, 80, 'Matematika'),
      tanggal: clampStr(payload.tanggal, 32, new Date().toISOString().slice(0, 10)),
      kkm: clampNum(payload.kkm, 0, 100, 75),
      status: (payload.status === 'Final' ? 'Final' : 'Draf') as 'Draf' | 'Final',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'assessments', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `assessments/${id}`);
    }
  },

  async updateAssessmentStatus(id: string, status: 'Draf' | 'Final'): Promise<void> {
    try {
      await updateDoc(doc(db, 'assessments', id), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `assessments/${id}`);
    }
  },

  listPenilaian: (role: UserRole, uid: string) =>
    scopedList<PenilaianRecord>('grades', role, uid, 'ownerUid', 150),

  async createPenilaian(
    uid: string,
    payload: Partial<PenilaianRecord> & {
      jenisPenilaian?: AssessmentItem['jenis'];
      judulPenilaian?: string;
    }
  ): Promise<PenilaianRecord> {
    const id = makeSafeId('grd');
    const f = clampNum(payload.formatif, 0, 100, 0);
    const tg = clampNum(payload.tugas ?? f, 0, 100, f);
    const s = clampNum(payload.sts, 0, 100, 0);
    const a = clampNum(payload.sas, 0, 100, 0);
    const t = clampNum(payload.tahfidz, 0, 100, 0);
    const nilaiAkhir = Math.round((f + tg + s + a + t) / 5);
    const predikat = calcPredikat(nilaiAkhir);
    const kelas = clampStr(payload.kelas, 40, 'Kelas 4A');
    const mapel = clampStr(payload.mapel, 80, 'Matematika');
    const requestedAssessmentId = clampStr(payload.assessmentId, 128, '').replace(/[^a-zA-Z0-9_-]/g, '');
    const assessmentId = requestedAssessmentId || makeSafeId('asm');

    const docData = {
      ownerUid: uid,
      assessmentId,
      nisDemo: clampStr(payload.nisDemo || payload.nis, 40, `DEMO-${Date.now().toString().slice(-6)}`),
      namaSantri: clampStr(payload.namaSantri, 120, 'Santri'),
      kelas,
      mapel,
      formatif: f,
      tugas: tg,
      sts: s,
      sas: a,
      tahfidz: t,
      nilaiAkhir,
      predikat,
      semester: clampStr(payload.semester, 40, 'Ganjil 2026/2027'),
      guru: clampStr(payload.guru, 120, 'Guru'),
      status: 'Draf' as const,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const batch = writeBatch(db);
      if (!requestedAssessmentId) {
        const jenis: AssessmentItem['jenis'] = payload.jenisPenilaian ?? 'Formatif';
        batch.set(doc(db, 'assessments', assessmentId), {
          ownerUid: uid,
          judul: clampStr(payload.judulPenilaian, 160, `Penilaian ${jenis} ${mapel} ${kelas}`),
          jenis,
          kelas,
          mapel,
          tanggal: new Date().toISOString().slice(0, 10),
          kkm: 75,
          status: 'Draf',
          isDemo: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'grades', id), docData);
      await batch.commit();
      return { id, ...docData, nis: docData.nisDemo };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `grades/${id}`);
    }
  },

  async updatePenilaian(
    id: string,
    payload: {
      formatif: number;
      tugas: number;
      sts: number;
      sas: number;
      tahfidz: number;
      status?: 'Draf' | 'Terkunci';
    }
  ): Promise<{ nilaiAkhir: number; predikat: PenilaianRecord['predikat'] }> {
    const f = clampNum(payload.formatif, 0, 100, 0);
    const tg = clampNum(payload.tugas, 0, 100, 0);
    const s = clampNum(payload.sts, 0, 100, 0);
    const a = clampNum(payload.sas, 0, 100, 0);
    const t = clampNum(payload.tahfidz, 0, 100, 0);
    const nilaiAkhir = Math.round((f + tg + s + a + t) / 5);
    const predikat = calcPredikat(nilaiAkhir);
    const patch: Record<string, unknown> = {
      formatif: f,
      tugas: tg,
      sts: s,
      sas: a,
      tahfidz: t,
      nilaiAkhir,
      predikat,
      updatedAt: serverTimestamp(),
    };
    if (payload.status === 'Draf' || payload.status === 'Terkunci') {
      patch.status = payload.status;
    }
    try {
      await updateDoc(doc(db, 'grades', id), patch);
      return { nilaiAkhir, predikat };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `grades/${id}`);
    }
  },

  // ---------------- Tahap 5.4: Learning Documents ----------------
  listAdminPembelajaran: (role: UserRole, uid: string) =>
    scopedList<AdminPembelajaranDoc>('learning_documents', role, uid, 'ownerUid', 100),

  async createAdminPembelajaran(
    uid: string,
    payload: Partial<AdminPembelajaranDoc>
  ): Promise<AdminPembelajaranDoc> {
    const id = makeSafeId('doc');
    const docData = {
      ownerUid: uid,
      kode: `ADM-${Date.now().toString().slice(-6)}`,
      judul: clampStr(payload.judul, 180, 'Dokumen Perangkat'),
      jenis: (payload.jenis ?? 'Modul Ajar') as AdminPembelajaranDoc['jenis'],
      kelas: clampStr(payload.kelas, 40, 'Kelas 4A'),
      mapel: clampStr(payload.mapel, 80, 'Matematika'),
      guru: clampStr(payload.guru, 120, 'Guru'),
      tahunAjaran: clampStr(payload.tahunAjaran, 32, '2026/2027'),
      diunggah: new Date().toISOString().slice(0, 10),
      ukuran: clampStr(payload.ukuran, 24, '1.2 MB'),
      status: 'Menunggu Verifikasi' as const,
      catatanVerifikator: '',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'learning_documents', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `learning_documents/${id}`);
    }
  },

  async updateAdminPembelajaran(
    id: string,
    payload: Partial<AdminPembelajaranDoc>
  ): Promise<void> {
    const patch: Record<string, unknown> = {
      diunggah: new Date().toISOString().slice(0, 10),
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.judul === 'string') patch.judul = clampStr(payload.judul, 180);
    if (payload.jenis) patch.jenis = payload.jenis;
    if (typeof payload.kelas === 'string') patch.kelas = clampStr(payload.kelas, 40);
    if (typeof payload.mapel === 'string') patch.mapel = clampStr(payload.mapel, 80);
    if (typeof payload.ukuran === 'string') patch.ukuran = clampStr(payload.ukuran, 24);
    try {
      await updateDoc(doc(db, 'learning_documents', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `learning_documents/${id}`);
    }
  },

  async updateAdminPembelajaranStatus(
    id: string,
    status: AdminPembelajaranDoc['status'],
    catatanVerifikator?: string
  ): Promise<void> {
    const patch: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof catatanVerifikator === 'string') {
      patch.catatanVerifikator = clampStr(catatanVerifikator, 400);
    }
    try {
      await updateDoc(doc(db, 'learning_documents', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `learning_documents/${id}`);
    }
  },

  // ---------------- Tahap 5.5: Schedules ----------------
  listJadwal: (role: UserRole, uid: string) =>
    scopedList<JadwalEntry>('schedules', role, uid, 'teacherUid', 100),

  async createJadwal(uid: string, payload: Partial<JadwalEntry>): Promise<JadwalEntry> {
    const id = makeSafeId('jdw');
    const targetTeacherUid =
      clampStr(payload.teacherUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid;
    const docData = {
      hari: (payload.hari ?? 'Senin') as JadwalEntry['hari'],
      jamKe: clampStr(payload.jamKe, 24, '1–2'),
      waktu: clampStr(payload.waktu, 40, '07.30 – 08.40'),
      kelas: clampStr(payload.kelas, 40, 'Kelas 4A'),
      mapel: clampStr(payload.mapel, 80, 'Matematika'),
      guru: clampStr(payload.guru, 120, 'Guru'),
      teacherUid: targetTeacherUid,
      guruPengganti: clampStr(payload.guruPengganti, 120, ''),
      catatanJadwal: clampStr(payload.catatanJadwal, 240, ''),
      ruang: clampStr(payload.ruang, 40, 'R. Kelas'),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'schedules', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `schedules/${id}`);
    }
  },

  async updateJadwal(id: string, payload: Partial<JadwalEntry>): Promise<void> {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (payload.hari) patch.hari = payload.hari;
    if (typeof payload.jamKe === 'string') patch.jamKe = clampStr(payload.jamKe, 24);
    if (typeof payload.waktu === 'string') patch.waktu = clampStr(payload.waktu, 40);
    if (typeof payload.kelas === 'string') patch.kelas = clampStr(payload.kelas, 40);
    if (typeof payload.mapel === 'string') patch.mapel = clampStr(payload.mapel, 80);
    if (typeof payload.guru === 'string') patch.guru = clampStr(payload.guru, 120);
    if (typeof payload.teacherUid === 'string') {
      patch.teacherUid = clampStr(payload.teacherUid, 128).replace(/[^a-zA-Z0-9_-]/g, '');
    }
    if (typeof payload.guruPengganti === 'string') {
      patch.guruPengganti = clampStr(payload.guruPengganti, 120);
    }
    if (typeof payload.catatanJadwal === 'string') {
      patch.catatanJadwal = clampStr(payload.catatanJadwal, 240);
    }
    if (typeof payload.ruang === 'string') patch.ruang = clampStr(payload.ruang, 40);

    try {
      await updateDoc(doc(db, 'schedules', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `schedules/${id}`);
    }
  },

  // ---------------- Tahap 5.6: Monitoring ----------------
  listMonitoring: (role: UserRole, uid: string) =>
    scopedList<MonitoringItem>('monitoring_records', role, uid, 'teacherUid', 80),

  async createMonitoring(uid: string, payload: Partial<MonitoringItem>): Promise<MonitoringItem> {
    const id = makeSafeId('mon');
    const targetTeacherUid =
      clampStr(payload.teacherUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid;
    const j = clampNum(payload.jurnalHarian, 0, 100, 0);
    const ab = clampNum(payload.absensi, 0, 100, 0);
    const p = clampNum(payload.penilaian, 0, 100, 0);
    const pr = clampNum(payload.perangkatAjar, 0, 100, 0);
    const rataRata = Math.round((j + ab + p + pr) / 4);
    const status: MonitoringItem['status'] =
      rataRata >= 90 ? 'Lengkap' : rataRata >= 80 ? 'Dalam Proses' : 'Perlu Tindak Lanjut';

    const docData = {
      supervisorUid: uid,
      teacherUid: targetTeacherUid,
      guru: clampStr(payload.guru, 120, 'Guru'),
      kelas: clampStr(payload.kelas, 40, 'Kelas 4A'),
      jurnalHarian: j,
      absensi: ab,
      penilaian: p,
      perangkatAjar: pr,
      rataRata,
      status,
      tindakLanjutStatus: (payload.tindakLanjutStatus ??
        (status === 'Lengkap' ? 'Tuntas' : 'Dalam Pendampingan')) as NonNullable<
        MonitoringItem['tindakLanjutStatus']
      >,
      catatanSupervisor: clampStr(payload.catatanSupervisor, 400, 'Supervisi tercatat'),
      terakhirDiperbarui: new Date().toISOString().slice(0, 10),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'monitoring_records', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `monitoring_records/${id}`);
    }
  },

  async updateMonitoring(id: string, payload: Partial<MonitoringItem>): Promise<MonitoringItem['status']> {
    const j = clampNum(payload.jurnalHarian, 0, 100, 0);
    const ab = clampNum(payload.absensi, 0, 100, 0);
    const p = clampNum(payload.penilaian, 0, 100, 0);
    const pr = clampNum(payload.perangkatAjar, 0, 100, 0);
    const rataRata = Math.round((j + ab + p + pr) / 4);
    const status: MonitoringItem['status'] =
      rataRata >= 90 ? 'Lengkap' : rataRata >= 80 ? 'Dalam Proses' : 'Perlu Tindak Lanjut';

    try {
      await updateDoc(doc(db, 'monitoring_records', id), {
        jurnalHarian: j,
        absensi: ab,
        penilaian: p,
        perangkatAjar: pr,
        rataRata,
        status,
        tindakLanjutStatus: payload.tindakLanjutStatus ?? 'Dalam Pendampingan',
        catatanSupervisor: clampStr(payload.catatanSupervisor, 400, ''),
        terakhirDiperbarui: new Date().toISOString().slice(0, 10),
        updatedAt: serverTimestamp(),
      });
      return status;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `monitoring_records/${id}`);
    }
  },

  // ---------------- Tahap 5.7: Curriculum Programs ----------------
  listPrograms: (role: UserRole, uid: string) =>
    scopedList<ProgramKurikulumItem>('curriculum_programs', role, uid, null, 60),

  async createProgram(uid: string, payload: Partial<ProgramKurikulumItem>): Promise<ProgramKurikulumItem> {
    const id = makeSafeId('prg');
    const docData = {
      ownerUid: uid,
      namaProgram: clampStr(payload.namaProgram, 180, 'Program Kurikulum'),
      kategori: (payload.kategori ?? 'Program Qurani') as ProgramKurikulumItem['kategori'],
      frekuensi: (payload.frekuensi ?? 'Bulanan') as NonNullable<ProgramKurikulumItem['frekuensi']>,
      periode: clampStr(payload.periode, 64, 'Semester Ganjil'),
      penanggungJawab: clampStr(payload.penanggungJawab, 120, 'Waka Kurikulum'),
      targetCapaian: clampStr(payload.targetCapaian, 240, 'Tuntas sesuai jadwal'),
      progres: clampNum(payload.progres, 0, 100, 0),
      status: (payload.status ?? 'Perencanaan') as ProgramKurikulumItem['status'],
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'curriculum_programs', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `curriculum_programs/${id}`);
    }
  },

  async updateProgram(id: string, payload: Partial<ProgramKurikulumItem>): Promise<void> {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.namaProgram === 'string') patch.namaProgram = clampStr(payload.namaProgram, 180);
    if (payload.kategori) patch.kategori = payload.kategori;
    if (payload.frekuensi) patch.frekuensi = payload.frekuensi;
    if (typeof payload.periode === 'string') patch.periode = clampStr(payload.periode, 64);
    if (typeof payload.penanggungJawab === 'string') {
      patch.penanggungJawab = clampStr(payload.penanggungJawab, 120);
    }
    if (typeof payload.targetCapaian === 'string') {
      patch.targetCapaian = clampStr(payload.targetCapaian, 240);
    }
    if (typeof payload.progres === 'number') patch.progres = clampNum(payload.progres, 0, 100, 0);
    if (payload.status) patch.status = payload.status;

    try {
      await updateDoc(doc(db, 'curriculum_programs', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `curriculum_programs/${id}`);
    }
  },

  // ---------------- Tahap 5.8: Learning Modules ----------------
  listModuls: (role: UserRole, uid: string) =>
    scopedList<DatabaseModulItem>('learning_modules', role, uid, null, 80),

  async createModul(uid: string, payload: Partial<DatabaseModulItem>): Promise<DatabaseModulItem> {
    const id = makeSafeId('mod');
    const docData = {
      ownerUid: uid,
      kodeModul: `MDL-${Date.now().toString().slice(-4)}`,
      judul: clampStr(payload.judul, 180, 'Modul Ajar'),
      kategori: (payload.kategori ?? 'Modul Ajar') as NonNullable<DatabaseModulItem['kategori']>,
      jenjangKelas: clampStr(payload.jenjangKelas, 40, 'Kelas 4'),
      mapel: clampStr(payload.mapel, 80, 'Matematika'),
      penyusun: clampStr(payload.penyusun, 120, 'Guru'),
      format: (payload.format === 'DOCX' || payload.format === 'PPTX' ? payload.format : 'PDF') as DatabaseModulItem['format'],
      tahun: clampStr(payload.tahun, 24, '2026/2027'),
      diunduh: 0,
      ukuran: clampStr(payload.ukuran, 24, '1.5 MB'),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'learning_modules', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `learning_modules/${id}`);
    }
  },

  async updateModul(id: string, payload: Partial<DatabaseModulItem>): Promise<void> {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.judul === 'string') patch.judul = clampStr(payload.judul, 180);
    if (payload.kategori) patch.kategori = payload.kategori;
    if (typeof payload.jenjangKelas === 'string') patch.jenjangKelas = clampStr(payload.jenjangKelas, 40);
    if (typeof payload.mapel === 'string') patch.mapel = clampStr(payload.mapel, 80);
    if (typeof payload.penyusun === 'string') patch.penyusun = clampStr(payload.penyusun, 120);
    if (payload.format) patch.format = payload.format;
    if (typeof payload.tahun === 'string') patch.tahun = clampStr(payload.tahun, 24);
    if (typeof payload.ukuran === 'string') patch.ukuran = clampStr(payload.ukuran, 24);

    try {
      await updateDoc(doc(db, 'learning_modules', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `learning_modules/${id}`);
    }
  },

  async incrementModulDownload(id: string): Promise<void> {
    try {
      await updateDoc(doc(db, 'learning_modules', id), {
        diunduh: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `learning_modules/${id}`);
    }
  },

  // ---------------- Tahap 5.9: Kelas 6 + US + TKA + Graduates + Diplomas ----------------
  listKelas6: (role: UserRole, uid: string) =>
    scopedList<DataKelas6Item>('grade6_students', role, uid, 'waliKelasUid', 80),

  async createKelas6(uid: string, payload: Partial<DataKelas6Item>): Promise<DataKelas6Item> {
    const id = makeSafeId('k6');
    const targetWaliKelasUid =
      clampStr(payload.waliKelasUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid;
    const to2 = clampNum(payload.tryOut2, 0, 100, 0);
    const kesiapanUjian: DataKelas6Item['kesiapanUjian'] =
      to2 >= 80 ? 'Siap' : to2 >= 70 ? 'Pendampingan' : 'Perlu Bimbingan';

    const docData = {
      waliKelasUid: targetWaliKelasUid,
      nisDemo: clampStr(payload.nisDemo || payload.nis, 40, `DEMO-21${Date.now().toString().slice(-4)}`),
      nisnDemo: clampStr(payload.nisnDemo || payload.nisn, 40, `001456${Date.now().toString().slice(-4)}`),
      namaSantri: clampStr(payload.namaSantri, 120, 'Santri Kelas 6'),
      rombel: (payload.rombel === '6B' ? '6B' : '6A') as '6A' | '6B',
      pembimbingTahfidz: clampStr(payload.pembimbingTahfidz, 120, 'Pembimbing Tahfidz'),
      targetJuz: clampStr(payload.targetJuz, 32, '3 Juz'),
      capaianJuz: clampStr(payload.capaianJuz, 32, '2,4 Juz'),
      rataAkademik: clampNum(payload.rataAkademik, 0, 100, 0),
      tryOut1: clampNum(payload.tryOut1, 0, 100, 0),
      tryOut2: to2,
      kesiapanUjian,
      statusBerkasIjazah: (payload.statusBerkasIjazah === 'Lengkap'
        ? 'Lengkap'
        : 'Proses Verifikasi') as DataKelas6Item['statusBerkasIjazah'],
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'grade6_students', id), docData);
      return { id, ...docData, nis: docData.nisDemo, nisn: docData.nisnDemo };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `grade6_students/${id}`);
    }
  },

  async updateKelas6(id: string, payload: Partial<DataKelas6Item>): Promise<void> {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.waliKelasUid === 'string') {
      patch.waliKelasUid = clampStr(payload.waliKelasUid, 128).replace(/[^a-zA-Z0-9_-]/g, '');
    }
    if (payload.rombel) patch.rombel = payload.rombel;
    if (typeof payload.pembimbingTahfidz === 'string') {
      patch.pembimbingTahfidz = clampStr(payload.pembimbingTahfidz, 120);
    }
    if (typeof payload.targetJuz === 'string') patch.targetJuz = clampStr(payload.targetJuz, 32);
    if (typeof payload.capaianJuz === 'string') patch.capaianJuz = clampStr(payload.capaianJuz, 32);
    if (typeof payload.rataAkademik === 'number') {
      patch.rataAkademik = clampNum(payload.rataAkademik, 0, 100, 0);
    }
    if (typeof payload.tryOut1 === 'number') patch.tryOut1 = clampNum(payload.tryOut1, 0, 100, 0);
    if (typeof payload.tryOut2 === 'number') patch.tryOut2 = clampNum(payload.tryOut2, 0, 100, 0);
    if (payload.kesiapanUjian) patch.kesiapanUjian = payload.kesiapanUjian;
    if (payload.statusBerkasIjazah) patch.statusBerkasIjazah = payload.statusBerkasIjazah;

    try {
      await updateDoc(doc(db, 'grade6_students', id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `grade6_students/${id}`);
    }
  },

  listUsResults: (role: UserRole, uid: string) =>
    scopedList<UsResultItem>('us_results', role, uid, 'waliKelasUid', 80),

  async createUsResult(uid: string, payload: Partial<UsResultItem>): Promise<UsResultItem> {
    const id = makeSafeId('us');
    const nilaiUs = clampNum(payload.nilaiUs, 0, 100, 0);
    const predikat = calcPredikat(nilaiUs);
    const docData = {
      waliKelasUid: clampStr(payload.waliKelasUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid,
      nisDemo: clampStr(payload.nisDemo, 40, `DEMO-21${Date.now().toString().slice(-4)}`),
      namaSantri: clampStr(payload.namaSantri, 120, 'Santri Kelas 6'),
      rombel: (payload.rombel === '6B' ? '6B' : '6A') as '6A' | '6B',
      mapel: clampStr(payload.mapel, 80, 'Matematika'),
      nilaiUs,
      predikat,
      statusLulus: (payload.statusLulus ?? (nilaiUs >= 70 ? 'Lulus' : 'Perbaikan')) as UsResultItem['statusLulus'],
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'us_results', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `us_results/${id}`);
    }
  },

  async updateUsResult(id: string, nilaiUs: number, statusLulus: UsResultItem['statusLulus']): Promise<void> {
    const safeNilai = clampNum(nilaiUs, 0, 100, 0);
    try {
      await updateDoc(doc(db, 'us_results', id), {
        nilaiUs: safeNilai,
        predikat: calcPredikat(safeNilai),
        statusLulus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `us_results/${id}`);
    }
  },

  listTkaResults: (role: UserRole, uid: string) =>
    scopedList<TkaResultItem>('tka_results', role, uid, 'waliKelasUid', 80),

  async createTkaResult(uid: string, payload: Partial<TkaResultItem>): Promise<TkaResultItem> {
    const id = makeSafeId('tka');
    const literasi = clampNum(payload.literasi, 0, 100, 0);
    const numerasi = clampNum(payload.numerasi, 0, 100, 0);
    const sains = clampNum(payload.sains, 0, 100, 0);
    const docData = {
      waliKelasUid: clampStr(payload.waliKelasUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid,
      nisDemo: clampStr(payload.nisDemo, 40, `DEMO-21${Date.now().toString().slice(-4)}`),
      namaSantri: clampStr(payload.namaSantri, 120, 'Santri Kelas 6'),
      rombel: (payload.rombel === '6B' ? '6B' : '6A') as '6A' | '6B',
      paketTka: clampStr(payload.paketTka, 64, 'Try Out TKA'),
      literasi,
      numerasi,
      sains,
      nilaiTotal: literasi + numerasi + sains,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'tka_results', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `tka_results/${id}`);
    }
  },

  async updateTkaResult(id: string, payload: Partial<TkaResultItem>): Promise<void> {
    const literasi = clampNum(payload.literasi, 0, 100, 0);
    const numerasi = clampNum(payload.numerasi, 0, 100, 0);
    const sains = clampNum(payload.sains, 0, 100, 0);
    try {
      await updateDoc(doc(db, 'tka_results', id), {
        paketTka: clampStr(payload.paketTka, 64, 'Try Out TKA'),
        literasi,
        numerasi,
        sains,
        nilaiTotal: literasi + numerasi + sains,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `tka_results/${id}`);
    }
  },

  listGraduates: (role: UserRole, uid: string) =>
    scopedList<GraduateRecordItem>('graduate_records', role, uid, 'waliKelasUid', 80),

  async createGraduate(uid: string, payload: Partial<GraduateRecordItem>): Promise<GraduateRecordItem> {
    const id = makeSafeId('grad');
    const docData = {
      waliKelasUid: clampStr(payload.waliKelasUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid,
      nisDemo: clampStr(payload.nisDemo, 40, `DEMO-21${Date.now().toString().slice(-4)}`),
      namaSantri: clampStr(payload.namaSantri, 120, 'Santri Lulusan'),
      rombel: (payload.rombel === '6B' ? '6B' : '6A') as '6A' | '6B',
      tahunLulus: clampStr(payload.tahunLulus, 24, '2026/2027'),
      capaianAkhirTahfidz: clampStr(payload.capaianAkhirTahfidz, 40, '3 Juz'),
      statusKelulusan: (payload.statusKelulusan === 'Lulus' ? 'Lulus' : 'Proses Sidang') as GraduateRecordItem['statusKelulusan'],
      tujuanLanjutan: clampStr(payload.tujuanLanjutan, 120, ''),
      statusMelanjutkan: (payload.statusMelanjutkan ?? 'Belum Terdata') as NonNullable<
        GraduateRecordItem['statusMelanjutkan']
      >,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'graduate_records', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `graduate_records/${id}`);
    }
  },

  async updateGraduate(id: string, payload: Partial<GraduateRecordItem>): Promise<void> {
    try {
      await updateDoc(doc(db, 'graduate_records', id), {
        capaianAkhirTahfidz: clampStr(payload.capaianAkhirTahfidz, 40, '3 Juz'),
        statusKelulusan: (payload.statusKelulusan === 'Lulus' ? 'Lulus' : 'Proses Sidang'),
        tujuanLanjutan: clampStr(payload.tujuanLanjutan, 120, ''),
        statusMelanjutkan: payload.statusMelanjutkan ?? 'Belum Terdata',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `graduate_records/${id}`);
    }
  },

  listDiplomas: (role: UserRole, uid: string) =>
    scopedList<DiplomaRecordItem>('diploma_records', role, uid, 'waliKelasUid', 80),

  async createDiploma(uid: string, payload: Partial<DiplomaRecordItem>): Promise<DiplomaRecordItem> {
    const id = makeSafeId('dip');
    const docData = {
      waliKelasUid: clampStr(payload.waliKelasUid, 128, uid).replace(/[^a-zA-Z0-9_-]/g, '') || uid,
      nisDemo: clampStr(payload.nisDemo, 40, `DEMO-21${Date.now().toString().slice(-4)}`),
      namaSantri: clampStr(payload.namaSantri, 120, 'Santri Lulusan'),
      rombel: (payload.rombel === '6B' ? '6B' : '6A') as '6A' | '6B',
      nomorIjazahDemo: clampStr(payload.nomorIjazahDemo, 64, `IJZ-DEMO-${Date.now().toString().slice(-5)}`),
      statusVerifikasi: (payload.statusVerifikasi ?? 'Proses Verifikasi') as DiplomaRecordItem['statusVerifikasi'],
      tanggalTerbit: clampStr(payload.tanggalTerbit, 32, ''),
      statusPengambilan: (payload.statusPengambilan === 'Sudah Diambil' ? 'Sudah Diambil' : 'Belum Diambil') as NonNullable<
        DiplomaRecordItem['statusPengambilan']
      >,
      tanggalAmbil: clampStr(payload.tanggalAmbil, 32, ''),
      pengambil: clampStr(payload.pengambil, 120, ''),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'diploma_records', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `diploma_records/${id}`);
    }
  },

  async updateDiploma(id: string, payload: Partial<DiplomaRecordItem>): Promise<void> {
    try {
      await updateDoc(doc(db, 'diploma_records', id), {
        nomorIjazahDemo: clampStr(payload.nomorIjazahDemo, 64, 'IJZ-DEMO'),
        statusVerifikasi: payload.statusVerifikasi ?? 'Proses Verifikasi',
        tanggalTerbit: clampStr(payload.tanggalTerbit, 32, ''),
        statusPengambilan: payload.statusPengambilan ?? 'Belum Diambil',
        tanggalAmbil: clampStr(payload.tanggalAmbil, 32, ''),
        pengambil: clampStr(payload.pengambil, 120, ''),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `diploma_records/${id}`);
    }
  },

  // ---------------- Reports ----------------
  listLaporan: (role: UserRole, uid: string) =>
    scopedList<LaporanItem>('reports', role, uid, null, 60),

  async createLaporan(uid: string, payload: Partial<LaporanItem>): Promise<LaporanItem> {
    const id = makeSafeId('lap');
    const docData = {
      ownerUid: uid,
      kode: `LAP-${Date.now().toString().slice(-6)}`,
      judul: clampStr(payload.judul, 180, 'Laporan Kurikulum'),
      kategori: (payload.kategori ?? 'Jurnal') as LaporanItem['kategori'],
      periode: clampStr(payload.periode, 64, 'Desember 2026'),
      format: (payload.format === 'XLSX' ? 'XLSX' : 'PDF') as LaporanItem['format'],
      status: 'Siap Unduh' as const,
      terakhirDibuat: new Date().toISOString().slice(0, 10),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'reports', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
    }
  },
};
