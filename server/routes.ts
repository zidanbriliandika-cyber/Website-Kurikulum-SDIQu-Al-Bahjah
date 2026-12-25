import { Router } from 'express';
import {
  buildDashboardSummary,
  demoAbsensi,
  demoAdminGuru,
  demoAdminPembelajaran,
  demoJadwal,
  demoJurnal,
  demoKelas6,
  demoLaporan,
  demoModuls,
  demoMonitoring,
  demoPenilaian,
  demoPrograms,
  ROLE_PROFILES,
} from './demoData.ts';
import type {
  AbsensiRecord,
  AdminGuruRecord,
  AdminPembelajaranDoc,
  DatabaseModulItem,
  DataKelas6Item,
  JadwalEntry,
  JurnalEntry,
  LaporanItem,
  MonitoringItem,
  PenilaianRecord,
  ProgramKurikulumItem,
} from '../src/types/curriculum.ts';

export const apiRouter = Router();

function ensureDemoTag(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '[DEMO]';
  return trimmed.includes('[DEMO]') ? trimmed : `${trimmed} [DEMO]`;
}

apiRouter.get('/roles', (_req, res) => {
  res.json(Object.values(ROLE_PROFILES));
});

apiRouter.get('/dashboard', (_req, res) => {
  res.json(buildDashboardSummary());
});

// Jurnal Harian Pembelajaran
apiRouter.get('/jurnal', (req, res) => {
  const { kelas, status } = req.query;
  let items = [...demoJurnal];
  if (typeof kelas === 'string' && kelas !== 'Semua') {
    items = items.filter((item) => item.kelas === kelas);
  }
  if (typeof status === 'string' && status !== 'Semua') {
    items = items.filter((item) => item.status === status);
  }
  res.json(items);
});

apiRouter.post('/jurnal', (req, res) => {
  const {
    tanggal,
    kelas,
    mapel,
    guru,
    jamKe,
    materiPokok,
    metode,
    mediaPembelajaran,
    project,
    hadir,
    izin,
    sakit,
    alpha,
    catatan,
  } = req.body ?? {};
  if (!kelas || !mapel || !materiPokok || !guru) {
    res.status(400).json({ message: 'Kelas, mata pelajaran, guru, dan materi pokok wajib diisi.' });
    return;
  }
  const newEntry: JurnalEntry = {
    id: `jrn-${Date.now()}`,
    tanggal: typeof tanggal === 'string' && tanggal ? tanggal : new Date().toISOString().slice(0, 10),
    kelas: String(kelas).trim(),
    mapel: String(mapel).trim(),
    guru: ensureDemoTag(String(guru)),
    jamKe: typeof jamKe === 'string' && jamKe ? jamKe.trim() : '1–2',
    materiPokok: ensureDemoTag(String(materiPokok)),
    metode: typeof metode === 'string' && metode.trim() ? metode.trim() : 'Diskusi & Latihan Terbimbing',
    mediaPembelajaran:
      typeof mediaPembelajaran === 'string' && mediaPembelajaran.trim()
        ? mediaPembelajaran.trim()
        : 'Papan Tulis & LKPD',
    project:
      typeof project === 'string' && project.trim()
        ? ensureDemoTag(project)
        : 'Pembelajaran Reguler (Non-Proyek) [DEMO]',
    hadir: Math.max(0, Number(hadir) || 0),
    izin: Math.max(0, Number(izin) || 0),
    sakit: Math.max(0, Number(sakit) || 0),
    alpha: Math.max(0, Number(alpha) || 0),
    status: 'Menunggu Verifikasi',
    catatan: typeof catatan === 'string' ? catatan.trim() : '',
  };
  demoJurnal.unshift(newEntry);
  res.status(201).json(newEntry);
});

apiRouter.patch('/jurnal/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body ?? {};
  const allowed = ['Terverifikasi', 'Menunggu Verifikasi', 'Perlu Revisi'];
  if (!allowed.includes(status)) {
    res.status(400).json({ message: 'Status jurnal tidak valid.' });
    return;
  }
  const target = demoJurnal.find((item) => item.id === id);
  if (!target) {
    res.status(404).json({ message: 'Data jurnal tidak ditemukan.' });
    return;
  }
  target.status = status;
  res.json(target);
});

// Absensi Santri
apiRouter.get('/absensi', (_req, res) => {
  res.json(demoAbsensi);
});

apiRouter.post('/absensi', (req, res) => {
  const { tanggal, nis, namaSantri, kelas, jenisKelamin, status, keterangan, waliKelas } = req.body ?? {};
  if (!namaSantri || !kelas) {
    res.status(400).json({ message: 'Nama santri dan kelas wajib diisi.' });
    return;
  }
  const allowed: AbsensiRecord['status'][] = ['Hadir', 'Sakit', 'Izin', 'Alpha'];
  const validStatus: AbsensiRecord['status'] = allowed.includes(status) ? status : 'Hadir';
  const newItem: AbsensiRecord = {
    id: `abs-${Date.now()}`,
    tanggal: typeof tanggal === 'string' && tanggal ? tanggal : new Date().toISOString().slice(0, 10),
    nis: nis ? String(nis).trim() : `DEMO-26${String(demoAbsensi.length + 10).padStart(4, '0')}`,
    namaSantri: ensureDemoTag(String(namaSantri)),
    kelas: String(kelas).trim(),
    jenisKelamin: jenisKelamin === 'P' ? 'P' : 'L',
    status: validStatus,
    keterangan: keterangan ? ensureDemoTag(String(keterangan)) : 'Dicatat manual [DEMO]',
    waliKelas: waliKelas ? ensureDemoTag(String(waliKelas)) : 'Wali Kelas [DEMO]',
  };
  demoAbsensi.unshift(newItem);
  res.status(201).json(newItem);
});

apiRouter.patch('/absensi/:id', (req, res) => {
  const { id } = req.params;
  const { status, keterangan } = req.body ?? {};
  const allowed: AbsensiRecord['status'][] = ['Hadir', 'Sakit', 'Izin', 'Alpha'];
  if (!allowed.includes(status)) {
    res.status(400).json({ message: 'Status absensi tidak valid.' });
    return;
  }
  const target = demoAbsensi.find((item) => item.id === id);
  if (!target) {
    res.status(404).json({ message: 'Data absensi santri tidak ditemukan.' });
    return;
  }
  target.status = status;
  if (typeof keterangan === 'string') {
    target.keterangan = keterangan.trim();
  }
  res.json(target);
});

// Penilaian Santri
apiRouter.get('/penilaian', (_req, res) => {
  res.json(demoPenilaian);
});

apiRouter.post('/penilaian', (req, res) => {
  const { nis, namaSantri, kelas, mapel, formatif, sts, sas, tahfidz, guru } = req.body ?? {};
  if (!namaSantri || !kelas || !mapel) {
    res.status(400).json({ message: 'Nama santri, kelas, dan mata pelajaran wajib diisi.' });
    return;
  }
  const f = Math.min(100, Math.max(0, Number(formatif) || 0));
  const m = Math.min(100, Math.max(0, Number(sts) || 0));
  const a = Math.min(100, Math.max(0, Number(sas) || 0));
  const t = Math.min(100, Math.max(0, Number(tahfidz) || 0));
  const nilaiAkhir = Math.round((f + m + a + t) / 4);
  const predikat: PenilaianRecord['predikat'] =
    nilaiAkhir >= 88 ? 'A' : nilaiAkhir >= 76 ? 'B' : nilaiAkhir >= 65 ? 'C' : 'D';

  const newScore: PenilaianRecord = {
    id: `nil-${Date.now()}`,
    nis: nis ? String(nis).trim() : `DEMO-26${String(demoPenilaian.length + 20).padStart(4, '0')}`,
    namaSantri: ensureDemoTag(String(namaSantri)),
    kelas: String(kelas).trim(),
    mapel: String(mapel).trim(),
    formatif: f,
    sts: m,
    sas: a,
    tahfidz: t,
    nilaiAkhir,
    predikat,
    semester: 'Ganjil 2026/2027',
    guru: guru ? ensureDemoTag(String(guru)) : 'Guru Pengampu [DEMO]',
  };
  demoPenilaian.unshift(newScore);
  res.status(201).json(newScore);
});

// Administrasi Pembelajaran
apiRouter.get('/administrasi-pembelajaran', (_req, res) => {
  res.json(demoAdminPembelajaran);
});

apiRouter.post('/administrasi-pembelajaran', (req, res) => {
  const { judul, jenis, kelas, mapel, guru } = req.body ?? {};
  if (!judul || !jenis || !kelas || !mapel) {
    res.status(400).json({ message: 'Judul, jenis dokumen, kelas, dan mata pelajaran wajib diisi.' });
    return;
  }
  const newDoc: AdminPembelajaranDoc = {
    id: `doc-${Date.now()}`,
    kode: `ADM-2026-${String(demoAdminPembelajaran.length + 1).padStart(3, '0')}`,
    judul: ensureDemoTag(String(judul)),
    jenis,
    kelas: String(kelas).trim(),
    mapel: String(mapel).trim(),
    guru: guru ? ensureDemoTag(String(guru)) : 'Guru Demo [DEMO]',
    diunggah: new Date().toISOString().slice(0, 10),
    ukuran: '1.2 MB',
    status: 'Menunggu Verifikasi',
  };
  demoAdminPembelajaran.unshift(newDoc);
  res.status(201).json(newDoc);
});

apiRouter.patch('/administrasi-pembelajaran/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body ?? {};
  const allowed: AdminPembelajaranDoc['status'][] = ['Disetujui', 'Menunggu Verifikasi', 'Perlu Revisi', 'Belum Unggah'];
  if (!allowed.includes(status)) {
    res.status(400).json({ message: 'Status dokumen tidak valid.' });
    return;
  }
  const target = demoAdminPembelajaran.find((item) => item.id === id);
  if (!target) {
    res.status(404).json({ message: 'Dokumen tidak ditemukan.' });
    return;
  }
  target.status = status;
  res.json(target);
});

// Jadwal Pelajaran
apiRouter.get('/jadwal', (_req, res) => {
  res.json(demoJadwal);
});

apiRouter.post('/jadwal', (req, res) => {
  const { hari, jamKe, waktu, kelas, mapel, guru, ruang } = req.body ?? {};
  if (!hari || !kelas || !mapel || !guru) {
    res.status(400).json({ message: 'Hari, kelas, mata pelajaran, dan guru wajib diisi.' });
    return;
  }
  const allowedDays: JadwalEntry['hari'][] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
  const validDay: JadwalEntry['hari'] = allowedDays.includes(hari) ? hari : 'Senin';
  const newSlot: JadwalEntry = {
    id: `jdw-${Date.now()}`,
    hari: validDay,
    jamKe: jamKe ? String(jamKe).trim() : '1–2',
    waktu: waktu ? String(waktu).trim() : '07.30 – 08.40',
    kelas: String(kelas).trim(),
    mapel: String(mapel).trim(),
    guru: ensureDemoTag(String(guru)),
    ruang: ruang ? String(ruang).trim() : 'R. Kelas',
  };
  demoJadwal.unshift(newSlot);
  res.status(201).json(newSlot);
});

// Administrasi Guru
apiRouter.get('/administrasi-guru', (_req, res) => {
  res.json(demoAdminGuru);
});

apiRouter.post('/administrasi-guru', (req, res) => {
  const { nama, jabatan, mapelUtama, kelasAmpu, statusKepegawaian } = req.body ?? {};
  if (!nama || !jabatan || !mapelUtama) {
    res.status(400).json({ message: 'Nama guru, jabatan, dan mata pelajaran utama wajib diisi.' });
    return;
  }
  const newTeacher: AdminGuruRecord = {
    id: `gr-${Date.now()}`,
    nip: `DEMO-G${String(demoAdminGuru.length + 1).padStart(3, '0')}`,
    nama: ensureDemoTag(String(nama)),
    jabatan: String(jabatan).trim(),
    mapelUtama: String(mapelUtama).trim(),
    kelasAmpu: kelasAmpu ? String(kelasAmpu).trim() : 'Kelas 1A',
    statusKepegawaian:
      statusKepegawaian === 'Kontrak' || statusKepegawaian === 'Tahfidz' ? statusKepegawaian : 'Tetap Yayasan',
    kelengkapanBerkas: 60,
    berkasWajib: { skMengajar: true, protaPromes: true, modulAjar: false, jurnalHarian: true, daftarNilai: false },
  };
  demoAdminGuru.unshift(newTeacher);
  res.status(201).json(newTeacher);
});

// Monitoring Administrasi
apiRouter.get('/monitoring', (_req, res) => {
  res.json(demoMonitoring);
});

apiRouter.post('/monitoring', (req, res) => {
  const { guru, kelas, jurnalHarian, absensi, penilaian, perangkatAjar, catatanSupervisor } = req.body ?? {};
  if (!guru || !kelas) {
    res.status(400).json({ message: 'Nama guru dan kelas wajib diisi.' });
    return;
  }
  const j = Math.min(100, Math.max(0, Number(jurnalHarian) || 0));
  const ab = Math.min(100, Math.max(0, Number(absensi) || 0));
  const p = Math.min(100, Math.max(0, Number(penilaian) || 0));
  const pr = Math.min(100, Math.max(0, Number(perangkatAjar) || 0));
  const rataRata = Math.round((j + ab + p + pr) / 4);
  const status: MonitoringItem['status'] =
    rataRata >= 90 ? 'Lengkap' : rataRata >= 80 ? 'Dalam Proses' : 'Perlu Tindak Lanjut';

  const item: MonitoringItem = {
    id: `mon-${Date.now()}`,
    guru: ensureDemoTag(String(guru)),
    kelas: String(kelas).trim(),
    jurnalHarian: j,
    absensi: ab,
    penilaian: p,
    perangkatAjar: pr,
    rataRata,
    status,
    catatanSupervisor: catatanSupervisor ? ensureDemoTag(String(catatanSupervisor)) : 'Supervisi tercatat [DEMO]',
    terakhirDiperbarui: new Date().toISOString().slice(0, 10),
  };
  demoMonitoring.unshift(item);
  res.status(201).json(item);
});

// Program Kurikulum
apiRouter.get('/program', (_req, res) => {
  res.json(demoPrograms);
});

apiRouter.post('/program', (req, res) => {
  const { namaProgram, kategori, periode, penanggungJawab, targetCapaian } = req.body ?? {};
  if (!namaProgram || !kategori || !periode) {
    res.status(400).json({ message: 'Nama program, kategori, dan periode wajib diisi.' });
    return;
  }
  const newProgram: ProgramKurikulumItem = {
    id: `prg-${Date.now()}`,
    namaProgram: ensureDemoTag(String(namaProgram)),
    kategori,
    periode: String(periode).trim(),
    penanggungJawab: penanggungJawab ? ensureDemoTag(String(penanggungJawab)) : 'Waka Kurikulum [DEMO]',
    targetCapaian: targetCapaian ? String(targetCapaian).trim() : 'Terlaksana sesuai jadwal [DEMO]',
    progres: 0,
    status: 'Perencanaan',
  };
  demoPrograms.unshift(newProgram);
  res.status(201).json(newProgram);
});

// Database Modul
apiRouter.get('/modul', (_req, res) => {
  res.json(demoModuls);
});

apiRouter.post('/modul', (req, res) => {
  const { judul, jenjangKelas, mapel, format, penyusun } = req.body ?? {};
  if (!judul || !jenjangKelas || !mapel) {
    res.status(400).json({ message: 'Judul, jenjang kelas, dan mata pelajaran wajib diisi.' });
    return;
  }
  const newModul: DatabaseModulItem = {
    id: `mod-${Date.now()}`,
    kodeModul: `MDL-DM-${String(demoModuls.length + 1).padStart(2, '0')}`,
    judul: ensureDemoTag(String(judul)),
    jenjangKelas: String(jenjangKelas).trim(),
    mapel: String(mapel).trim(),
    penyusun: penyusun ? ensureDemoTag(String(penyusun)) : 'Tim Kurikulum [DEMO]',
    format: format === 'DOCX' || format === 'PPTX' ? format : 'PDF',
    tahun: '2026/2027',
    diunduh: 0,
    ukuran: '1.5 MB',
  };
  demoModuls.unshift(newModul);
  res.status(201).json(newModul);
});

apiRouter.post('/modul/:id/unduh', (req, res) => {
  const target = demoModuls.find((m) => m.id === req.params.id);
  if (!target) {
    res.status(404).json({ message: 'Modul tidak ditemukan.' });
    return;
  }
  target.diunduh += 1;
  res.json(target);
});

// Data Kelas 6
apiRouter.get('/kelas-6', (_req, res) => {
  res.json(demoKelas6);
});

apiRouter.post('/kelas-6', (req, res) => {
  const { namaSantri, rombel, pembimbingTahfidz, targetJuz, capaianJuz, rataAkademik, tryOut1, tryOut2 } = req.body ?? {};
  if (!namaSantri || !rombel) {
    res.status(400).json({ message: 'Nama santri dan rombel wajib diisi.' });
    return;
  }
  const to2 = Math.min(100, Math.max(0, Number(tryOut2) || 0));
  const kesiapanUjian: DataKelas6Item['kesiapanUjian'] =
    to2 >= 80 ? 'Siap' : to2 >= 70 ? 'Pendampingan' : 'Perlu Bimbingan';

  const item: DataKelas6Item = {
    id: `k6-${Date.now()}`,
    nis: `DEMO-2106${String(demoKelas6.length + 10).padStart(2, '0')}`,
    nisn: `00145600${String(demoKelas6.length + 10).padStart(2, '0')}`,
    namaSantri: ensureDemoTag(String(namaSantri)),
    rombel: rombel === '6B' ? '6B' : '6A',
    pembimbingTahfidz: pembimbingTahfidz ? ensureDemoTag(String(pembimbingTahfidz)) : 'Pembimbing Tahfidz [DEMO]',
    targetJuz: targetJuz ? String(targetJuz).trim() : '3 Juz',
    capaianJuz: capaianJuz ? String(capaianJuz).trim() : '2,0 Juz',
    rataAkademik: Math.min(100, Math.max(0, Number(rataAkademik) || 0)),
    tryOut1: Math.min(100, Math.max(0, Number(tryOut1) || 0)),
    tryOut2: to2,
    kesiapanUjian,
    statusBerkasIjazah: 'Proses Verifikasi',
  };
  demoKelas6.unshift(item);
  res.status(201).json(item);
});

// Laporan
apiRouter.get('/laporan', (_req, res) => {
  res.json(demoLaporan);
});

apiRouter.post('/laporan', (req, res) => {
  const { judul, kategori, periode, format } = req.body ?? {};
  if (!judul || !kategori || !periode) {
    res.status(400).json({ message: 'Judul, kategori, dan periode laporan wajib diisi.' });
    return;
  }
  const newReport: LaporanItem = {
    id: `lap-${Date.now()}`,
    kode: `LAP-DM-${String(demoLaporan.length + 1).padStart(4, '0')}`,
    judul: ensureDemoTag(String(judul)),
    kategori,
    periode: String(periode).trim(),
    format: format === 'XLSX' ? 'XLSX' : 'PDF',
    status: 'Siap Unduh',
    terakhirDibuat: new Date().toISOString().slice(0, 10),
  };
  demoLaporan.unshift(newReport);
  res.status(201).json(newReport);
});
