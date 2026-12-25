export type UserRole =
  | 'Administrator'
  | 'Kepala Sekolah'
  | 'Waka Kurikulum'
  | 'Guru';

export type ModuleId =
  | 'dashboard'
  | 'database-santri'
  | 'database-kelas'
  | 'jurnal'
  | 'absensi'
  | 'penilaian'
  | 'administrasi-pembelajaran'
  | 'jadwal'
  | 'administrasi-guru'
  | 'monitoring'
  | 'program'
  | 'modul'
  | 'kelas-6'
  | 'laporan';

export interface RoleProfile {
  role: UserRole;
  displayName: string;
  title: string;
  permissionsSummary: string;
  allowedModules: ModuleId[];
  assignedClasses: string[];
  canCreate: boolean;
  canVerify: boolean;
  canExport: boolean;
  canManageRoles: boolean;
}

export interface LearningActivityPoint {
  label: string;
  jurnal: number;
  kehadiran: number;
  target: number;
}

export interface AgendaItem {
  id: string;
  tanggal: string;
  judul: string;
  unit: string;
  penanggungJawab: string;
  status: 'Terjadwal' | 'Berlangsung' | 'Selesai';
}

export interface DashboardSummary {
  tahunPelajaran: string;
  semester: string;
  isDemo: boolean;
  stats: {
    totalGuru: number;
    guruAktif: number;
    totalSantri: number;
    santriPutra: number;
    santriPutri: number;
    totalKelas: number;
    totalJurnalBulanIni: number;
    targetJurnalBulanIni: number;
    rataKehadiranPersen: number;
    administrasiTerkumpul: number;
    administrasiTotal: number;
  };
  agendaKurikulum: AgendaItem[];
  aktivitasMingguan: LearningActivityPoint[];
  aktivitasBulanan: LearningActivityPoint[];
  ringkasanKelas: {
    kelas: string;
    jumlahSantri: number;
    kehadiranPersen: number;
    jurnalMasuk: number;
    progresAdminPersen: number;
  }[];
  pengumpulanTerbaru: {
    id: string;
    guru: string;
    dokumen: string;
    kelas: string;
    waktu: string;
    status: 'Terkumpul' | 'Menunggu Verifikasi' | 'Perlu Revisi';
  }[];
}

export interface JurnalEntry {
  id: string;
  ownerUid?: string;
  tanggal: string;
  kelas: string;
  mapel: string;
  guru: string;
  jamKe: string;
  materiPokok: string;
  kegiatanPembelajaran?: string;
  metode: string;
  mediaPembelajaran: string;
  project: string;
  kendala?: string;
  tindakLanjut?: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
  status: 'Terverifikasi' | 'Menunggu Verifikasi' | 'Perlu Revisi';
  verifiedByUid?: string;
  catatan: string;
}

export interface AttendanceChangeLog {
  timestamp: string;
  actorName: string;
  actorUid: string;
  fromStatus: string;
  toStatus: string;
  note?: string;
}

export interface AttendanceSessionItem {
  id: string;
  ownerUid: string;
  tanggal: string;
  classId?: string;
  kelas: string;
  mapel?: string;
  waliKelas: string;
  totalHadir: number;
  totalIzin: number;
  totalSakit: number;
  totalAlpha: number;
  status: 'Terbuka' | 'Terkunci';
}

export interface AbsensiRecord {
  id: string;
  ownerUid?: string;
  sessionId?: string;
  tanggal: string;
  nis: string;
  nisDemo?: string;
  namaSantri: string;
  kelas: string;
  mapel?: string;
  jenisKelamin: 'L' | 'P';
  status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpha';
  keterangan: string;
  waliKelas: string;
  changeHistory?: AttendanceChangeLog[];
}

export interface PenilaianRecord {
  id: string;
  ownerUid?: string;
  assessmentId?: string;
  nis: string;
  nisDemo?: string;
  namaSantri: string;
  kelas: string;
  mapel: string;
  formatif: number; // Nilai Harian
  tugas?: number; // Nilai Tugas
  sts: number; // PTS
  sas: number; // PAS
  tahfidz: number;
  nilaiAkhir: number;
  predikat: 'A' | 'B' | 'C' | 'D';
  semester: string;
  guru: string;
  status?: 'Draf' | 'Terkunci';
}

export interface AssessmentItem {
  id: string;
  ownerUid: string;
  judul: string;
  jenis: 'Formatif' | 'STS' | 'SAS' | 'Tahfidz';
  kelas: string;
  mapel: string;
  tanggal: string;
  kkm: number;
  status: 'Draf' | 'Final';
}

export interface AdminPembelajaranDoc {
  id: string;
  ownerUid?: string;
  kode: string;
  judul: string;
  jenis: 'ATP' | 'Modul Ajar' | 'Prota' | 'Promes' | 'KKTP' | 'Silabus Tahfidz';
  kelas: string;
  mapel: string;
  guru: string;
  tahunAjaran?: string;
  diunggah: string;
  ukuran: string;
  status: 'Disetujui' | 'Menunggu Verifikasi' | 'Perlu Revisi' | 'Belum Unggah';
  catatanVerifikator?: string;
}

export interface JadwalEntry {
  id: string;
  teacherUid?: string;
  hari: 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat';
  jamKe: string;
  waktu: string;
  kelas: string;
  mapel: string;
  guru: string;
  guruPengganti?: string;
  catatanJadwal?: string;
  ruang: string;
}

export interface AdminGuruRecord {
  id: string;
  ownerUid?: string;
  nip: string;
  nipDemo?: string;
  nama: string;
  jenisKelamin?: 'L' | 'P';
  alamat?: string;
  nomorTelepon?: string;
  email?: string;
  jabatan: string;
  tugasTambahan?: string;
  mapelUtama: string;
  kelasAmpu: string;
  statusKepegawaian: 'Tetap Yayasan' | 'Kontrak' | 'Tahfidz';
  statusAktif?: boolean;
  kelengkapanBerkas: number;
  berkasWajib: {
    skMengajar: boolean;
    protaPromes: boolean;
    modulAjar: boolean;
    jurnalHarian: boolean;
    daftarNilai: boolean;
  };
}

export interface MonitoringItem {
  id: string;
  supervisorUid?: string;
  teacherUid?: string;
  guru: string;
  kelas: string;
  jurnalHarian: number;
  absensi: number;
  penilaian: number;
  perangkatAjar: number;
  rataRata: number;
  status: 'Lengkap' | 'Dalam Proses' | 'Perlu Tindak Lanjut';
  tindakLanjutStatus?: 'Belum Ditindaklanjuti' | 'Dalam Pendampingan' | 'Tuntas';
  catatanSupervisor: string;
  terakhirDiperbarui: string;
}

export interface ProgramKurikulumItem {
  id: string;
  ownerUid?: string;
  namaProgram: string;
  kategori: 'Intrakurikuler' | 'Program Qurani' | 'Kokurikuler' | 'Peningkatan Mutu';
  frekuensi?: 'Harian' | 'Mingguan' | 'Bulanan' | 'Tahunan';
  periode: string;
  penanggungJawab: string;
  targetCapaian: string;
  progres: number;
  status: 'Berjalan' | 'Perencanaan' | 'Selesai';
}

export interface DatabaseModulItem {
  id: string;
  ownerUid?: string;
  kodeModul: string;
  judul: string;
  kategori?: 'Modul Ajar' | 'LKPD' | 'Panduan Tahfidz' | 'Bahan Ajar';
  jenjangKelas: string;
  mapel: string;
  penyusun: string;
  format: 'PDF' | 'DOCX' | 'PPTX';
  tahun: string;
  diunduh: number;
  ukuran: string;
}

export interface DataKelas6Item {
  id: string;
  waliKelasUid?: string;
  nis: string;
  nisn: string;
  nisDemo?: string;
  nisnDemo?: string;
  namaSantri: string;
  rombel: '6A' | '6B';
  pembimbingTahfidz: string;
  targetJuz: string;
  capaianJuz: string;
  rataAkademik: number;
  tryOut1: number;
  tryOut2: number;
  kesiapanUjian: 'Siap' | 'Pendampingan' | 'Perlu Bimbingan';
  statusBerkasIjazah: 'Lengkap' | 'Proses Verifikasi';
}

export interface LaporanItem {
  id: string;
  ownerUid?: string;
  kode: string;
  judul: string;
  kategori: 'Jurnal' | 'Absensi' | 'Penilaian' | 'Monitoring' | 'Program' | 'Kelas 6';
  periode: string;
  format: 'PDF' | 'XLSX';
  status: 'Siap Unduh' | 'Draf';
  terakhirDibuat: string;
}

export interface UserAccountRecord {
  uid: string;
  displayName: string;
  email?: string;
  role: UserRole;
  teacherId?: string;
  assignedClasses?: string[];
  isActive: boolean;
  emailVerifiedStatus?: boolean;
  authProvider?: string;
}

export interface UsResultItem {
  id: string;
  waliKelasUid: string;
  nisDemo: string;
  namaSantri: string;
  rombel: '6A' | '6B';
  mapel: string;
  nilaiUs: number;
  predikat: 'A' | 'B' | 'C' | 'D';
  statusLulus: 'Lulus' | 'Perbaikan' | 'Proses';
}

export interface TkaResultItem {
  id: string;
  waliKelasUid: string;
  nisDemo: string;
  namaSantri: string;
  rombel: '6A' | '6B';
  paketTka: string;
  literasi: number;
  numerasi: number;
  sains: number;
  nilaiTotal: number;
}

export interface GraduateRecordItem {
  id: string;
  waliKelasUid: string;
  nisDemo: string;
  namaSantri: string;
  rombel: '6A' | '6B';
  tahunLulus: string;
  capaianAkhirTahfidz: string;
  statusKelulusan: 'Lulus' | 'Proses Sidang';
  tujuanLanjutan?: string;
  statusMelanjutkan?: 'Sudah Diterima' | 'Proses Pendaftaran' | 'Belum Terdata';
}

export interface DiplomaRecordItem {
  id: string;
  waliKelasUid: string;
  nisDemo: string;
  namaSantri: string;
  rombel: '6A' | '6B';
  nomorIjazahDemo: string;
  statusVerifikasi: 'Lengkap' | 'Proses Verifikasi' | 'Terbit';
  tanggalTerbit?: string;
  statusPengambilan?: 'Belum Diambil' | 'Sudah Diambil';
  tanggalAmbil?: string;
  pengambil?: string;
}

export interface StudentMasterItem {
  id: string;
  nisDemo: string;
  nisnDemo?: string;
  namaSantri: string;
  classId: string;
  kelasNama: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir?: string;
  tanggalLahir?: string;
  alamat?: string;
  namaOrtu?: string;
  pekerjaanOrtu?: string;
  kontakOrtu?: string;
  waliKelasUid: string;
  statusAktif: boolean;
}

export interface SchoolClassItem {
  id: string;
  namaKelas: string;
  tingkat: number;
  rombel: string;
  waliKelasUid: string;
  waliKelasNama: string;
  tahunAjaranId: string;
  tahunPelajaran?: string;
  kapasitas: number;
  statusKelas?: 'Aktif' | 'Arsip';
}

export interface AcademicYearItem {
  id: string;
  tahunPelajaran: string;
  semester: 'Ganjil' | 'Genap';
  isActive: boolean;
}

