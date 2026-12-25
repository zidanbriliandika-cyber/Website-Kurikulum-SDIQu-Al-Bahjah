import type { ModuleId } from '../types/curriculum.ts';

export interface NavItemConfig {
  id: ModuleId;
  label: string;
  section: 'Utama' | 'Akademik & Santri' | 'Administrasi & Mutu' | 'Program & Arsip';
  description: string;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    section: 'Utama',
    description: 'Ringkasan eksekutif, statistik kurikulum, agenda, dan grafik aktivitas pembelajaran.',
  },
  {
    id: 'database-santri',
    label: 'Database Santri',
    section: 'Akademik & Santri',
    description: 'Data induk santri, NIS/NISN, rombel aktif, dan kontak wali dengan perlindungan data pribadi.',
  },
  {
    id: 'database-kelas',
    label: 'Database Kelas',
    section: 'Akademik & Santri',
    description: 'Pengelolaan rombongan belajar kelas 1–6, wali kelas, kapasitas, tahun pelajaran, dan daftar santri.',
  },
  {
    id: 'jurnal',
    label: 'Jurnal Harian Pembelajaran',
    section: 'Akademik & Santri',
    description: 'Catatan harian KBM guru beserta kegiatan, metode, kendala, tindak lanjut, dan verifikasi kurikuler.',
  },
  {
    id: 'absensi',
    label: 'Absensi Santri',
    section: 'Akademik & Santri',
    description: 'Rekap kehadiran harian santri per kelas dan pemantauan ketidakhadiran.',
  },
  {
    id: 'penilaian',
    label: 'Penilaian Santri',
    section: 'Akademik & Santri',
    description: 'Pengelolaan nilai formatif, STS, SAS, serta capaian tahfidz santri.',
  },
  {
    id: 'administrasi-pembelajaran',
    label: 'Administrasi Pembelajaran',
    section: 'Administrasi & Mutu',
    description: 'Repositori perangkat ajar: Prota, Promes, ATP, Modul Ajar, KKTP, dan Silabus.',
  },
  {
    id: 'jadwal',
    label: 'Jadwal Pelajaran',
    section: 'Akademik & Santri',
    description: 'Matriks jadwal pelajaran mingguan per kelas, mata pelajaran, dan asatidz.',
  },
  {
    id: 'administrasi-guru',
    label: 'Administrasi Guru',
    section: 'Administrasi & Mutu',
    description: 'Direktori pendidik, beban mengajar, dan kelengkapan berkas administrasi guru.',
  },
  {
    id: 'monitoring',
    label: 'Monitoring Administrasi',
    section: 'Administrasi & Mutu',
    description: 'Supervisi keterlaksanaan jurnal, absensi, penilaian, dan kelengkapan perangkat.',
  },
  {
    id: 'program',
    label: 'Program Kurikulum',
    section: 'Program & Arsip',
    description: 'Perencanaan dan pemantauan program unggulan intrakurikuler serta Qurani.',
  },
  {
    id: 'modul',
    label: 'Database Modul',
    section: 'Program & Arsip',
    description: 'Bank modul ajar, LKPD, panduan halaqah, dan bahan ajar terstandar.',
  },
  {
    id: 'kelas-6',
    label: 'Data Kelas 6',
    section: 'Program & Arsip',
    description: 'Pemantauan khusus kelas akhir: try out, munaqasyah tahfidz, dan kesiapan ijazah.',
  },
  {
    id: 'laporan',
    label: 'Laporan',
    section: 'Program & Arsip',
    description: 'Pusat unduhan rekapitulasi dan pencetakan laporan bidang kurikulum.',
  },
];

export const NAV_SECTIONS: NavItemConfig['section'][] = [
  'Utama',
  'Akademik & Santri',
  'Administrasi & Mutu',
  'Program & Arsip',
];
