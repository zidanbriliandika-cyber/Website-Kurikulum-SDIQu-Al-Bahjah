/**
 * Firestore Security Rules Emulator Test Suite
 * SIM Kurikulum SDIQu Al-Bahjah Cirebon
 *
 * Run against Firebase Emulator Suite:
 *   firebase emulators:exec --only firestore "node --test --experimental-strip-types firestore.rules.test.ts"
 */
import fs from 'node:fs';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-sim-kurikulum-2478c';
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

let testEnv: RulesTestEnvironment;

function dbFor(uid: string, emailVerified = true): Firestore {
  return testEnv
    .authenticatedContext(uid, {
      email: `${uid}@sdiqu.local`,
      email_verified: emailVerified,
    })
    .firestore() as unknown as Firestore;
}

function unauthDb(): Firestore {
  return testEnv.unauthenticatedContext().firestore() as unknown as Firestore;
}

async function seedUser(
  uid: string,
  role: 'Administrator' | 'Kepala Sekolah' | 'Waka Kurikulum' | 'Guru',
  isActive = true,
  assignedClasses: string[] = []
) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'users', uid), {
      uid,
      displayName: `User ${uid}`,
      role,
      teacherId: uid,
      assignedClasses,
      isActive,
      emailVerifiedStatus: true,
      authProvider: 'password',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', uid, 'private', 'info'), {
      email: `${uid}@sdiqu.local`,
      updatedAt: serverTimestamp(),
    });
  });
}

async function seedBaselineFixtures() {
  await seedUser('admin-1', 'Administrator', true, []);
  await seedUser('kepsek-1', 'Kepala Sekolah', true, []);
  await seedUser('waka-1', 'Waka Kurikulum', true, []);
  await seedUser('guru-a', 'Guru', true, ['Kelas 4A']);
  await seedUser('guru-b', 'Guru', true, ['Kelas 6A']);
  await seedUser('guru-inactive', 'Guru', false, []);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;

    await setDoc(doc(db, 'classes', 'cls-4a'), {
      namaKelas: 'Kelas 4A',
      tingkat: 4,
      rombel: '4A',
      waliKelasUid: 'guru-a',
      waliKelasNama: 'Guru A [DEMO]',
      tahunAjaranId: 'tp-2026-2027',
      tahunPelajaran: '2026/2027',
      kapasitas: 28,
      statusKelas: 'Aktif',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'students', 'stu-4a'), {
      nisDemo: 'DEMO-4A01',
      nisnDemo: '0014560401',
      namaSantri: 'Santri Demo 4A [DEMO]',
      classId: 'cls-4a',
      kelasNama: 'Kelas 4A',
      jenisKelamin: 'L',
      waliKelasUid: 'guru-a',
      statusAktif: true,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'students', 'stu-6a'), {
      nisDemo: 'DEMO-6A01',
      nisnDemo: '0014560601',
      namaSantri: 'Santri Demo 6A [DEMO]',
      classId: 'cls-4a',
      kelasNama: 'Kelas 6A',
      jenisKelamin: 'P',
      waliKelasUid: 'guru-b',
      statusAktif: true,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'daily_journals', 'jrn-a-open'), {
      ownerUid: 'guru-a',
      tanggal: '2026-12-12',
      classId: 'cls-4a',
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      guru: 'Guru A [DEMO]',
      jamKe: '1-2',
      materiPokok: 'Pecahan Senilai [DEMO]',
      kegiatanPembelajaran: 'Apersepsi dan latihan pecahan',
      metode: 'Diskusi',
      mediaPembelajaran: 'Kartu Pecahan',
      project: 'Proyek Mini [DEMO]',
      kendala: '',
      tindakLanjut: '',
      hadir: 27,
      izin: 1,
      sakit: 0,
      alpha: 0,
      status: 'Menunggu Verifikasi',
      catatan: '',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'daily_journals', 'jrn-a-verified'), {
      ownerUid: 'guru-a',
      tanggal: '2026-12-11',
      classId: 'cls-4a',
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      guru: 'Guru A [DEMO]',
      jamKe: '1-2',
      materiPokok: 'Bilangan Bulat [DEMO]',
      metode: 'Diskusi',
      mediaPembelajaran: 'Papan Tulis',
      project: 'Non-Proyek [DEMO]',
      hadir: 28,
      izin: 0,
      sakit: 0,
      alpha: 0,
      status: 'Terverifikasi',
      verifiedByUid: 'kepsek-1',
      catatan: 'Terverifikasi',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'daily_journals', 'jrn-b-open'), {
      ownerUid: 'guru-b',
      tanggal: '2026-12-12',
      classId: 'cls-6a',
      kelas: 'Kelas 6A',
      mapel: 'Bahasa Arab',
      guru: 'Guru B [DEMO]',
      jamKe: '3-4',
      materiPokok: 'Hiwar [DEMO]',
      metode: 'Praktik',
      mediaPembelajaran: 'Audio',
      project: 'Non-Proyek [DEMO]',
      hadir: 26,
      izin: 0,
      sakit: 1,
      alpha: 0,
      status: 'Menunggu Verifikasi',
      catatan: '',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'attendance_sessions', 'ses-a-locked'), {
      ownerUid: 'guru-a',
      tanggal: '2026-12-10',
      classId: 'cls-4a',
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      waliKelas: 'Guru A [DEMO]',
      totalHadir: 27,
      totalIzin: 0,
      totalSakit: 1,
      totalAlpha: 0,
      status: 'Terkunci',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'attendance_records', 'abs-a-locked'), {
      sessionId: 'ses-a-locked',
      ownerUid: 'guru-a',
      tanggal: '2026-12-10',
      nisDemo: 'DEMO-4A01',
      namaSantri: 'Santri Demo 4A [DEMO]',
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      jenisKelamin: 'L',
      status: 'Hadir',
      keterangan: 'Tepat waktu',
      waliKelas: 'Guru A [DEMO]',
      changeHistory: [],
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'attendance_sessions', 'ses-a-open'), {
      ownerUid: 'guru-a',
      tanggal: '2026-12-12',
      classId: 'cls-4a',
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      waliKelas: 'Guru A [DEMO]',
      totalHadir: 28,
      totalIzin: 0,
      totalSakit: 0,
      totalAlpha: 0,
      status: 'Terbuka',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'attendance_sessions', 'ses-b-open'), {
      ownerUid: 'guru-b',
      tanggal: '2026-12-12',
      classId: 'cls-6a',
      kelas: 'Kelas 6A',
      mapel: 'Bahasa Arab',
      waliKelas: 'Guru B [DEMO]',
      totalHadir: 25,
      totalIzin: 0,
      totalSakit: 0,
      totalAlpha: 0,
      status: 'Terbuka',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'attendance_records', 'abs-b-open'), {
      sessionId: 'ses-b-open',
      ownerUid: 'guru-b',
      tanggal: '2026-12-12',
      nisDemo: 'DEMO-6A01',
      namaSantri: 'Santri Demo 6A [DEMO]',
      kelas: 'Kelas 6A',
      jenisKelamin: 'P',
      status: 'Hadir',
      keterangan: 'Tepat waktu',
      waliKelas: 'Guru B [DEMO]',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'learning_documents', 'doc-a-open'), {
      ownerUid: 'guru-a',
      kode: 'ADM-001',
      judul: 'Modul Ajar Matematika [DEMO]',
      jenis: 'Modul Ajar',
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      guru: 'Guru A [DEMO]',
      tahunAjaran: '2026/2027',
      diunggah: '2026-12-12',
      ukuran: '1.2 MB',
      status: 'Menunggu Verifikasi',
      catatanVerifikator: '',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'learning_documents', 'doc-b-open'), {
      ownerUid: 'guru-b',
      kode: 'ADM-002',
      judul: 'Modul Ajar Bahasa Arab [DEMO]',
      jenis: 'Modul Ajar',
      kelas: 'Kelas 6A',
      mapel: 'Bahasa Arab',
      guru: 'Guru B [DEMO]',
      diunggah: '2026-12-12',
      ukuran: '1.1 MB',
      status: 'Menunggu Verifikasi',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'grades', 'grd-b-1'), {
      ownerUid: 'guru-b',
      assessmentId: 'asm-b-1',
      nisDemo: 'DEMO-6A01',
      namaSantri: 'Santri Demo 6A [DEMO]',
      kelas: 'Kelas 6A',
      mapel: 'Bahasa Arab',
      formatif: 88,
      tugas: 87,
      sts: 86,
      sas: 90,
      tahfidz: 92,
      nilaiAkhir: 89,
      predikat: 'A',
      semester: 'Ganjil 2026/2027',
      guru: 'Guru B [DEMO]',
      status: 'Draf',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'reports', 'rep-1'), {
      ownerUid: 'waka-1',
      kode: 'LAP-01',
      judul: 'Laporan Kurikulum Ganjil [DEMO]',
      kategori: 'Program',
      periode: 'Ganjil 2026/2027',
      format: 'PDF',
      status: 'Siap Unduh',
      terakhirDibuat: '2026-12-12',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

describe('Firestore Security Rules — SIM Kurikulum SDIQu Al-Bahjah', () => {
  before(async () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: '127.0.0.1',
        port: 8080,
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedBaselineFixtures();
  });

  after(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  it('1. denies all unauthenticated reads and writes across protected collections', async () => {
    const db = unauthDb();
    await assertFails(getDoc(doc(db, 'students', 'stu-4a')));
    await assertFails(getDoc(doc(db, 'daily_journals', 'jrn-a-open')));
    await assertFails(getDoc(doc(db, 'grades', 'grd-b-1')));
    await assertFails(getDoc(doc(db, 'reports', 'rep-1')));
    await assertFails(getDoc(doc(db, 'users', 'guru-a')));
    await assertFails(
      setDoc(doc(db, 'students', 'stu-unauth'), {
        nisDemo: 'DEMO-X',
        namaSantri: 'Anon',
      })
    );
  });

  it('2. blocks unverified users, self-admin claims, self-activation, and role tampering', async () => {
    const unverifiedGuru = dbFor('guru-a', false);
    await assertFails(getDoc(doc(unverifiedGuru, 'daily_journals', 'jrn-a-open')));

    const newGoogleOrEmailUser = dbFor('new-user-1', true);
    await assertFails(
      setDoc(doc(newGoogleOrEmailUser, 'users', 'new-user-1'), {
        uid: 'new-user-1',
        displayName: 'New User',
        role: 'Administrator',
        teacherId: 'new-user-1',
        assignedClasses: [],
        isActive: true,
        emailVerifiedStatus: true,
        authProvider: 'google.com',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(newGoogleOrEmailUser, 'users', 'new-user-1'), {
        uid: 'new-user-1',
        displayName: 'New User',
        role: 'Guru',
        teacherId: 'new-user-1',
        assignedClasses: [],
        isActive: true,
        emailVerifiedStatus: true,
        authProvider: 'google.com',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    // Allowed: register inactive Guru awaiting Administrator activation (Google or Email)
    await assertSucceeds(
      setDoc(doc(newGoogleOrEmailUser, 'users', 'new-user-1'), {
        uid: 'new-user-1',
        displayName: 'New Google User',
        role: 'Guru',
        teacherId: 'new-user-1',
        assignedClasses: [],
        isActive: false,
        emailVerifiedStatus: true,
        authProvider: 'google.com',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    const guruADb = dbFor('guru-a', true);
    await assertFails(
      updateDoc(doc(guruADb, 'users', 'guru-a'), {
        role: 'Waka Kurikulum',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(guruADb, 'users', 'guru-a'), {
        assignedClasses: ['Kelas 6A'],
        updatedAt: serverTimestamp(),
      })
    );
    // Allowed: active owner syncs emailVerifiedStatus / authProvider / displayName
    await assertSucceeds(
      updateDoc(doc(guruADb, 'users', 'guru-a'), {
        emailVerifiedStatus: true,
        authProvider: 'google.com',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('3. completely denies inactive user (isActive: false) across collections', async () => {
    const inactiveDb = dbFor('guru-inactive', true);
    await assertFails(getDoc(doc(inactiveDb, 'subjects', 'sub-1')));
    await assertFails(getDocs(collection(inactiveDb, 'curriculum_programs')));
    await assertFails(
      setDoc(doc(inactiveDb, 'daily_journals', 'jrn-inactive'), {
        ownerUid: 'guru-inactive',
        tanggal: '2026-12-12',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        guru: 'Guru Nonaktif',
        jamKe: '1',
        materiPokok: 'Materi',
        metode: 'Ceramah',
        mediaPembelajaran: 'Papan',
        project: 'Non-Proyek',
        hadir: 20,
        izin: 0,
        sakit: 0,
        alpha: 0,
        status: 'Menunggu Verifikasi',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('4. enforces Administrator full authority and blocks self-deletion', async () => {
    const adminDb = dbFor('admin-1', true);
    await assertSucceeds(
      updateDoc(doc(adminDb, 'users', 'guru-inactive'), {
        role: 'Waka Kurikulum',
        isActive: true,
        assignedClasses: ['Kelas 5A'],
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(adminDb, 'academic_years', 'tp-2026-2027'), {
        tahunPelajaran: '2026/2027',
        semester: 'Ganjil',
        isActive: true,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(adminDb, 'users', 'admin-1')));
  });

  it('5. enforces Kepala Sekolah read/supervision/verification and blocks user role edits', async () => {
    const kepsekDb = dbFor('kepsek-1', true);
    await assertSucceeds(getDoc(doc(kepsekDb, 'reports', 'rep-1')));
    await assertSucceeds(getDoc(doc(kepsekDb, 'students', 'stu-4a')));
    await assertSucceeds(
      setDoc(doc(kepsekDb, 'monitoring_records', 'mon-1'), {
        supervisorUid: 'kepsek-1',
        teacherUid: 'guru-a',
        guru: 'Guru A [DEMO]',
        kelas: 'Kelas 4A',
        jurnalHarian: 95,
        absensi: 96,
        penilaian: 92,
        perangkatAjar: 90,
        rataRata: 93,
        status: 'Lengkap',
        tindakLanjutStatus: 'Tuntas',
        catatanSupervisor: 'Supervisi baik [DEMO]',
        terakhirDiperbarui: '2026-12-12',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(kepsekDb, 'daily_journals', 'jrn-a-open'), {
        status: 'Terverifikasi',
        verifiedByUid: 'kepsek-1',
        catatan: 'Disetujui Kepala Sekolah',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(kepsekDb, 'learning_documents', 'doc-a-open'), {
        status: 'Disetujui',
        catatanVerifikator: 'Dokumen lengkap dan rapi',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(kepsekDb, 'users', 'guru-a'), {
        role: 'Administrator',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(kepsekDb, 'reports', 'rep-1')));
  });

  it('6. enforces Waka Kurikulum master/curriculum/schedule/year access while blocking role/PII tampering', async () => {
    const wakaDb = dbFor('waka-1', true);
    await assertSucceeds(
      setDoc(doc(wakaDb, 'teachers', 'tchr-new'), {
        ownerUid: 'guru-a',
        nipDemo: 'DEMO-G099',
        nama: 'Guru A [DEMO]',
        jenisKelamin: 'L',
        jabatan: 'Guru Kelas 4A',
        tugasTambahan: 'Koordinator Tahfidz',
        mapelUtama: 'Matematika',
        kelasAmpu: 'Kelas 4A',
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
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(wakaDb, 'schedules', 'sch-1'), {
        hari: 'Senin',
        jamKe: '1-2',
        waktu: '07.30 - 08.40',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        guru: 'Guru A [DEMO]',
        teacherUid: 'guru-a',
        guruPengganti: '',
        catatanJadwal: 'Pengaturan normal',
        ruang: 'R. 4A',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(wakaDb, 'academic_years', 'tp-2027-2028'), {
        tahunPelajaran: '2027/2028',
        semester: 'Ganjil',
        isActive: false,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(wakaDb, 'daily_journals', 'jrn-a-open'), {
        status: 'Perlu Revisi',
        verifiedByUid: 'waka-1',
        catatan: 'Lengkapi tujuan pembelajaran',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(wakaDb, 'users', 'guru-a'), {
        role: 'Administrator',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(wakaDb, 'users', 'guru-a', 'private', 'info')));
  });

  it('7. enforces Guru scoped ownership and blocks cross-teacher reads/writes', async () => {
    const guruADb = dbFor('guru-a', true);
    const guruBDb = dbFor('guru-b', true);

    await assertSucceeds(
      setDoc(doc(guruADb, 'daily_journals', 'jrn-a-new'), {
        ownerUid: 'guru-a',
        tanggal: '2026-12-12',
        classId: 'cls-4a',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        guru: 'Guru A [DEMO]',
        jamKe: '3-4',
        materiPokok: 'Perkalian Pecahan [DEMO]',
        kegiatanPembelajaran: 'Latihan terbimbing dan diskusi kelompok',
        metode: 'Diskusi',
        mediaPembelajaran: 'LKPD',
        project: 'Non-Proyek [DEMO]',
        kendala: '',
        tindakLanjut: '',
        hadir: 28,
        izin: 0,
        sakit: 0,
        alpha: 0,
        status: 'Menunggu Verifikasi',
        catatan: '',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    const batch = writeBatch(guruADb);
    batch.set(doc(guruADb, 'assessments', 'asm-a-1'), {
      ownerUid: 'guru-a',
      judul: 'Formatif Pecahan [DEMO]',
      jenis: 'Formatif',
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      tanggal: '2026-12-12',
      kkm: 75,
      status: 'Draf',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(guruADb, 'grades', 'grd-a-1'), {
      ownerUid: 'guru-a',
      assessmentId: 'asm-a-1',
      nisDemo: 'DEMO-4A01',
      namaSantri: 'Santri Demo 4A [DEMO]',
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      formatif: 85,
      tugas: 86,
      sts: 84,
      sas: 88,
      tahfidz: 90,
      nilaiAkhir: 87,
      predikat: 'B',
      semester: 'Ganjil 2026/2027',
      guru: 'Guru A [DEMO]',
      status: 'Draf',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());

    // Allowed: Guru B (Grade 6 homeroom) manages own grade6_students doc
    await assertSucceeds(
      setDoc(doc(guruBDb, 'grade6_students', 'k6-b-1'), {
        waliKelasUid: 'guru-b',
        nisDemo: 'DEMO-6A01',
        nisnDemo: '0014560601',
        namaSantri: 'Santri Demo 6A [DEMO]',
        rombel: '6A',
        pembimbingTahfidz: 'Guru B',
        targetJuz: '3 Juz',
        capaianJuz: '2,8 Juz',
        rataAkademik: 89,
        tryOut1: 87,
        tryOut2: 90,
        kesiapanUjian: 'Siap',
        statusBerkasIjazah: 'Lengkap',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Denied: Cross-teacher access on Guru B records & Grade 6 data owned by Guru B
    await assertFails(getDoc(doc(guruADb, 'daily_journals', 'jrn-b-open')));
    await assertFails(
      updateDoc(doc(guruADb, 'daily_journals', 'jrn-b-open'), {
        materiPokok: 'Hijack',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(guruADb, 'attendance_records', 'abs-b-open')));
    await assertFails(getDoc(doc(guruADb, 'grades', 'grd-b-1')));
    await assertFails(getDoc(doc(guruADb, 'learning_documents', 'doc-b-open')));
    await assertFails(getDoc(doc(guruADb, 'students', 'stu-6a')));
    await assertFails(getDoc(doc(guruADb, 'grade6_students', 'k6-b-1')));
    await assertFails(getDoc(doc(guruADb, 'users', 'guru-b', 'private', 'info')));
    await assertFails(getDocs(collection(guruADb, 'reports')));
    await assertFails(getDocs(collection(guruADb, 'daily_journals')));

    await assertSucceeds(
      getDocs(query(collection(guruADb, 'daily_journals'), where('ownerUid', '==', 'guru-a')))
    );
  });

  it('8. enforces workflow locks and session lock/unlock boundaries', async () => {
    const guruADb = dbFor('guru-a', true);
    const wakaDb = dbFor('waka-1', true);

    // Denied: Guru self-verifying or editing verified journal
    await assertFails(
      updateDoc(doc(guruADb, 'daily_journals', 'jrn-a-open'), {
        status: 'Terverifikasi',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(guruADb, 'daily_journals', 'jrn-a-verified'), {
        materiPokok: 'Ubah setelah verifikasi',
        updatedAt: serverTimestamp(),
      })
    );

    // Denied: Guru editing attendance_record belonging to a locked session ('Terkunci')
    await assertFails(
      updateDoc(doc(guruADb, 'attendance_records', 'abs-a-locked'), {
        status: 'Izin',
        updatedAt: serverTimestamp(),
      })
    );

    // Allowed: Guru locks own open attendance_session, Denied: Guru unlocks locked session
    await assertSucceeds(
      updateDoc(doc(guruADb, 'attendance_sessions', 'ses-a-open'), {
        status: 'Terkunci',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(guruADb, 'attendance_sessions', 'ses-a-locked'), {
        status: 'Terbuka',
        updatedAt: serverTimestamp(),
      })
    );

    // Allowed: Waka Kurikulum unlocks locked session
    await assertSucceeds(
      updateDoc(doc(wakaDb, 'attendance_sessions', 'ses-a-locked'), {
        status: 'Terbuka',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('9. blocks shadow fields, out-of-range grades, and unauthorized /teachers creation', async () => {
    const guruADb = dbFor('guru-a', true);

    await assertFails(
      setDoc(doc(guruADb, 'teachers', 'tchr-self'), {
        ownerUid: 'guru-a',
        nipDemo: 'DEMO-SELF',
        nama: 'Guru A [DEMO]',
        jabatan: 'Guru',
        mapelUtama: 'Matematika',
        kelasAmpu: 'Kelas 4A',
        statusKepegawaian: 'Tetap Yayasan',
        kelengkapanBerkas: 50,
        berkasWajib: {
          skMengajar: true,
          protaPromes: false,
          modulAjar: false,
          jurnalHarian: false,
          daftarNilai: false,
        },
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(guruADb, 'grades', 'grd-poison'), {
        ownerUid: 'guru-a',
        nisDemo: 'DEMO-4A01',
        namaSantri: 'Santri',
        kelas: 'Kelas 4A',
        mapel: 'Matematika',
        formatif: 150,
        sts: 80,
        sas: 80,
        tahfidz: 80,
        nilaiAkhir: 98,
        predikat: 'A',
        semester: 'Ganjil',
        guru: 'Guru A',
        status: 'Draf',
        shadowField: true,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });
});
