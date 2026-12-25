import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AbsensiRecord,
  AdminGuruRecord,
  AdminPembelajaranDoc,
  DataKelas6Item,
  DiplomaRecordItem,
  GraduateRecordItem,
  JurnalEntry,
  MonitoringItem,
  PenilaianRecord,
  ProgramKurikulumItem,
  RoleProfile,
  SchoolClassItem,
  StudentMasterItem,
  TkaResultItem,
  UsResultItem,
} from '../types/curriculum.ts';

export interface ReportFilterState {
  tanggalDari: string;
  tanggalSampai: string;
  kelas: string;
  guru: string;
  mapel: string;
  tahunAjaran: string;
}

export interface LiveCurriculumDataset {
  teachers: AdminGuruRecord[];
  students: StudentMasterItem[];
  classes: SchoolClassItem[];
  journals: JurnalEntry[];
  attendance: AbsensiRecord[];
  grades: PenilaianRecord[];
  learningDocs: AdminPembelajaranDoc[];
  monitoring: MonitoringItem[];
  programs: ProgramKurikulumItem[];
  kelas6: DataKelas6Item[];
  usResults: UsResultItem[];
  tkaResults: TkaResultItem[];
  graduates: GraduateRecordItem[];
  diplomas: DiplomaRecordItem[];
}

function maskPhone(raw?: string): string {
  if (!raw) return '-';
  const clean = raw.trim();
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 4)}****${clean.slice(-2)}`;
}

function inDateRange(dateStr: string | undefined, from: string, to: string): boolean {
  if (!dateStr) return true;
  const d = dateStr.slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

function matchesText(val: string | undefined, filter: string): boolean {
  if (!filter || filter === 'Semua') return true;
  return (val || '').toLowerCase().includes(filter.toLowerCase());
}

function saveWorkbook(sheets: { name: string; rows: Record<string, unknown>[] }[], filename: string) {
  const wb = XLSX.utils.book_new();
  sheets.forEach((s) => {
    const safeRows = s.rows.length > 0 ? s.rows : [{ Keterangan: 'Tidak ada data sesuai filter' }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  });
  XLSX.writeFile(wb, filename);
}

function createInstitutionalPdf(
  title: string,
  filters: ReportFilterState,
  roleProfile: RoleProfile,
  landscape = false
): { doc: jsPDF; startY: number } {
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(14, 75, 53);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(201, 154, 46);
  doc.rect(0, 24, pageWidth, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('YAYASAN AL-BAHJAH CABANG CIREBON 1', 14, 9);
  doc.setFontSize(13);
  doc.text('SDS ISLAM QURANI (SDIQU) AL-BAHJAH', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Sistem Informasi Manajemen Bidang Kurikulum', 14, 20.5);

  doc.setTextColor(17, 34, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(title, 14, 33);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(76, 100, 89);
  const filterInfo = `Tahun Pelajaran: ${filters.tahunAjaran || '2026/2027'} | Kelas: ${filters.kelas} | Guru: ${filters.guru} | Mapel: ${filters.mapel} | Periode: ${filters.tanggalDari || 'Awal'} s.d. ${filters.tanggalSampai || 'Sekarang'}`;
  doc.text(filterInfo, 14, 38.5);
  doc.text(
    `Dicetak oleh: ${roleProfile.displayName} (${roleProfile.role}) · ${new Date().toISOString().slice(0, 10)}`,
    14,
    43
  );

  return { doc, startY: 48 };
}

export function filterDataset(data: LiveCurriculumDataset, filters: ReportFilterState): LiveCurriculumDataset {
  return {
    teachers: data.teachers.filter(
      (t) => matchesText(t.nama, filters.guru) && matchesText(t.kelasAmpu, filters.kelas) && matchesText(t.mapelUtama, filters.mapel)
    ),
    students: data.students.filter((s) => matchesText(s.kelasNama, filters.kelas)),
    classes: data.classes.filter(
      (c) => matchesText(c.namaKelas, filters.kelas) && matchesText(c.waliKelasNama, filters.guru)
    ),
    journals: data.journals.filter(
      (j) =>
        inDateRange(j.tanggal, filters.tanggalDari, filters.tanggalSampai) &&
        matchesText(j.kelas, filters.kelas) &&
        matchesText(j.guru, filters.guru) &&
        matchesText(j.mapel, filters.mapel)
    ),
    attendance: data.attendance.filter(
      (a) =>
        inDateRange(a.tanggal, filters.tanggalDari, filters.tanggalSampai) &&
        matchesText(a.kelas, filters.kelas) &&
        matchesText(a.waliKelas, filters.guru) &&
        matchesText(a.mapel || 'Harian', filters.mapel)
    ),
    grades: data.grades.filter(
      (g) =>
        matchesText(g.kelas, filters.kelas) &&
        matchesText(g.guru, filters.guru) &&
        matchesText(g.mapel, filters.mapel)
    ),
    learningDocs: data.learningDocs.filter(
      (d) =>
        matchesText(d.kelas, filters.kelas) &&
        matchesText(d.guru, filters.guru) &&
        matchesText(d.mapel, filters.mapel) &&
        matchesText(d.tahunAjaran || '2026/2027', filters.tahunAjaran)
    ),
    monitoring: data.monitoring.filter(
      (m) => matchesText(m.kelas, filters.kelas) && matchesText(m.guru, filters.guru)
    ),
    programs: data.programs.filter((p) => matchesText(p.penanggungJawab, filters.guru)),
    kelas6: data.kelas6.filter((k) => matchesText(`Kelas ${k.rombel}`, filters.kelas)),
    usResults: data.usResults.filter(
      (u) => matchesText(`Kelas ${u.rombel}`, filters.kelas) && matchesText(u.mapel, filters.mapel)
    ),
    tkaResults: data.tkaResults.filter((t) => matchesText(`Kelas ${t.rombel}`, filters.kelas)),
    graduates: data.graduates.filter((g) => matchesText(`Kelas ${g.rombel}`, filters.kelas)),
    diplomas: data.diplomas.filter((d) => matchesText(`Kelas ${d.rombel}`, filters.kelas)),
  };
}

export type ExcelExportKey =
  | 'guru'
  | 'santri'
  | 'kelas'
  | 'jurnal'
  | 'absensi'
  | 'penilaian'
  | 'admin-pembelajaran'
  | 'monitoring'
  | 'kelas-6';

export function exportExcelDataset(
  key: ExcelExportKey,
  rawData: LiveCurriculumDataset,
  filters: ReportFilterState,
  roleProfile: RoleProfile
) {
  const data = filterDataset(rawData, filters);
  const stamp = new Date().toISOString().slice(0, 10);
  const canSeePii = roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  switch (key) {
    case 'guru':
      saveWorkbook(
        [
          {
            name: 'Data Guru',
            rows: data.teachers.map((t) => ({
              NIP: t.nipDemo || t.nip,
              Nama: t.nama,
              JK: t.jenisKelamin || '-',
              Jabatan: t.jabatan,
              'Tugas Tambahan': t.tugasTambahan || '-',
              'Mapel Utama': t.mapelUtama,
              'Kelas Ampu': t.kelasAmpu,
              Kepegawaian: t.statusKepegawaian,
              'Kelengkapan (%)': t.kelengkapanBerkas,
              Status: t.statusAktif !== false ? 'Aktif' : 'Arsip',
            })),
          },
        ],
        `SDIQU-Data-Guru-${stamp}.xlsx`
      );
      return;
    case 'santri':
      saveWorkbook(
        [
          {
            name: 'Database Santri',
            rows: data.students.map((s) => ({
              NIS: s.nisDemo,
              NISN: s.nisnDemo || '-',
              'Nama Santri': s.namaSantri,
              JK: s.jenisKelamin,
              Kelas: s.kelasNama,
              'Nama Wali': s.namaOrtu || '-',
              'Kontak Wali': canSeePii ? s.kontakOrtu || '-' : maskPhone(s.kontakOrtu),
              Status: s.statusAktif !== false ? 'Aktif' : 'Arsip',
            })),
          },
        ],
        `SDIQU-Database-Santri-${stamp}.xlsx`
      );
      return;
    case 'kelas':
      saveWorkbook(
        [
          {
            name: 'Data Kelas',
            rows: data.classes.map((c) => {
              const jml = rawData.students.filter(
                (s) => (s.classId === c.id || s.kelasNama === c.namaKelas) && s.statusAktif !== false
              ).length;
              return {
                'Nama Kelas': c.namaKelas,
                Tingkat: c.tingkat,
                Rombel: c.rombel,
                'Wali Kelas': c.waliKelasNama,
                'Tahun Pelajaran': c.tahunPelajaran || '2026/2027',
                'Jumlah Santri': jml,
                Kapasitas: c.kapasitas,
                Status: c.statusKelas || 'Aktif',
              };
            }),
          },
        ],
        `SDIQU-Data-Kelas-${stamp}.xlsx`
      );
      return;
    case 'jurnal':
      saveWorkbook(
        [
          {
            name: 'Jurnal Pembelajaran',
            rows: data.journals.map((j) => ({
              Tanggal: j.tanggal,
              Jam: j.jamKe,
              Kelas: j.kelas,
              Mapel: j.mapel,
              Guru: j.guru,
              'Materi Pokok': j.materiPokok,
              Kegiatan: j.kegiatanPembelajaran || '-',
              Metode: j.metode,
              Media: j.mediaPembelajaran,
              Kendala: j.kendala || '-',
              'Tindak Lanjut': j.tindakLanjut || '-',
              Hadir: j.hadir,
              Izin: j.izin,
              Sakit: j.sakit,
              Alpha: j.alpha,
              Status: j.status,
              Catatan: j.catatan || '-',
            })),
          },
        ],
        `SDIQU-Jurnal-Pembelajaran-${stamp}.xlsx`
      );
      return;
    case 'absensi':
      saveWorkbook(
        [
          {
            name: 'Absensi Harian',
            rows: data.attendance.map((a) => ({
              Tanggal: a.tanggal,
              NIS: a.nisDemo || a.nis,
              'Nama Santri': a.namaSantri,
              Kelas: a.kelas,
              Mapel: a.mapel || 'Harian',
              Status: a.status,
              Keterangan: a.keterangan,
              Pengampu: a.waliKelas,
            })),
          },
        ],
        `SDIQU-Absensi-Santri-${stamp}.xlsx`
      );
      return;
    case 'penilaian':
      saveWorkbook(
        [
          {
            name: 'Rekap Penilaian',
            rows: data.grades.map((g) => ({
              NIS: g.nisDemo || g.nis,
              'Nama Santri': g.namaSantri,
              Kelas: g.kelas,
              Mapel: g.mapel,
              Harian: g.formatif,
              Tugas: g.tugas ?? g.formatif,
              PTS: g.sts,
              PAS: g.sas,
              Tahfidz: g.tahfidz,
              'Nilai Akhir': g.nilaiAkhir,
              Predikat: g.predikat,
              Status: g.status || 'Draf',
              Guru: g.guru,
            })),
          },
        ],
        `SDIQU-Penilaian-Santri-${stamp}.xlsx`
      );
      return;
    case 'admin-pembelajaran':
      saveWorkbook(
        [
          {
            name: 'Perangkat Pembelajaran',
            rows: data.learningDocs.map((d) => ({
              Kode: d.kode,
              Judul: d.judul,
              Jenis: d.jenis,
              Kelas: d.kelas,
              Mapel: d.mapel,
              Guru: d.guru,
              'Tahun Pelajaran': d.tahunAjaran || '2026/2027',
              Diunggah: d.diunggah,
              Status: d.status,
              'Catatan Verifikator': d.catatanVerifikator || '-',
            })),
          },
        ],
        `SDIQU-Administrasi-Pembelajaran-${stamp}.xlsx`
      );
      return;
    case 'monitoring':
      saveWorkbook(
        [
          {
            name: 'Monitoring Supervisi',
            rows: data.monitoring.map((m) => ({
              Guru: m.guru,
              Kelas: m.kelas,
              'Jurnal (%)': m.jurnalHarian,
              'Absensi (%)': m.absensi,
              'Penilaian (%)': m.penilaian,
              'Perangkat (%)': m.perangkatAjar,
              'Rata-Rata (%)': m.rataRata,
              Status: m.status,
              'Tindak Lanjut': m.tindakLanjutStatus || 'Dalam Pendampingan',
              'Catatan Supervisor': m.catatanSupervisor,
              Diperbarui: m.terakhirDiperbarui,
            })),
          },
        ],
        `SDIQU-Monitoring-Supervisi-${stamp}.xlsx`
      );
      return;
    case 'kelas-6':
      saveWorkbook(
        [
          {
            name: 'Santri Kelas 6',
            rows: data.kelas6.map((k) => ({
              NIS: k.nisDemo || k.nis,
              Nama: k.namaSantri,
              Rombel: k.rombel,
              'Target Juz': k.targetJuz,
              'Capaian Juz': k.capaianJuz,
              'Rata Akademik': k.rataAkademik,
              TO1: k.tryOut1,
              TO2: k.tryOut2,
              Kesiapan: k.kesiapanUjian,
            })),
          },
          {
            name: 'Hasil US',
            rows: data.usResults.map((u) => ({
              NIS: u.nisDemo,
              Nama: u.namaSantri,
              Rombel: u.rombel,
              Mapel: u.mapel,
              'Nilai US': u.nilaiUs,
              Predikat: u.predikat,
              Status: u.statusLulus,
            })),
          },
          {
            name: 'Hasil TKA',
            rows: data.tkaResults.map((t) => ({
              NIS: t.nisDemo,
              Nama: t.namaSantri,
              Rombel: t.rombel,
              Paket: t.paketTka,
              Literasi: t.literasi,
              Numerasi: t.numerasi,
              Sains: t.sains,
              Total: t.nilaiTotal,
            })),
          },
          {
            name: 'Kelulusan',
            rows: data.graduates.map((g) => ({
              NIS: g.nisDemo,
              Nama: g.namaSantri,
              Rombel: g.rombel,
              Tahun: g.tahunLulus,
              Tahfidz: g.capaianAkhirTahfidz,
              Status: g.statusKelulusan,
              'Sekolah Lanjutan': g.tujuanLanjutan || '-',
              'Status Melanjutkan': g.statusMelanjutkan || 'Belum Terdata',
            })),
          },
          {
            name: 'Ijazah',
            rows: data.diplomas.map((d) => ({
              NIS: d.nisDemo,
              Nama: d.namaSantri,
              Rombel: d.rombel,
              'No. Ijazah': d.nomorIjazahDemo,
              Verifikasi: d.statusVerifikasi,
              Terbit: d.tanggalTerbit || '-',
              Pengambilan: d.statusPengambilan || 'Belum Diambil',
              'Tgl Ambil': d.tanggalAmbil || '-',
              Pengambil: d.pengambil || '-',
            })),
          },
        ],
        `SDIQU-Data-Kelas-6-${stamp}.xlsx`
      );
  }
}

export type PdfReportKey =
  | 'jurnal'
  | 'absensi'
  | 'penilaian'
  | 'guru'
  | 'monitoring'
  | 'program'
  | 'kelas-6';

export function exportPdfReport(
  key: PdfReportKey,
  rawData: LiveCurriculumDataset,
  filters: ReportFilterState,
  roleProfile: RoleProfile
) {
  const data = filterDataset(rawData, filters);
  const stamp = new Date().toISOString().slice(0, 10);

  const runTable = (
    title: string,
    head: string[][],
    body: (string | number)[][],
    filename: string,
    landscape = true
  ) => {
    const { doc, startY } = createInstitutionalPdf(title, filters, roleProfile, landscape);
    autoTable(doc, {
      startY,
      head,
      body: body.length > 0 ? body : [['-', 'Tidak ada data sesuai filter yang dipilih', '-', '-', '-']],
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [14, 75, 53], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [246, 249, 247] },
    });
    doc.save(filename);
  };

  switch (key) {
    case 'jurnal':
      runTable(
        'LAPORAN JURNAL HARIAN PEMBELAJARAN',
        [['Tanggal', 'Kelas', 'Mapel', 'Guru', 'Materi Pokok', 'Metode', 'H/I/S/A', 'Status']],
        data.journals.map((j) => [
          j.tanggal,
          j.kelas,
          j.mapel,
          j.guru,
          j.materiPokok,
          j.metode,
          `${j.hadir}/${j.izin}/${j.sakit}/${j.alpha}`,
          j.status,
        ]),
        `Laporan-Jurnal-SDIQU-${stamp}.pdf`
      );
      return;
    case 'absensi':
      runTable(
        'LAPORAN REKAPITULASI ABSENSI SANTRI',
        [['Tanggal', 'NIS', 'Nama Santri', 'Kelas', 'Mapel', 'Status', 'Keterangan']],
        data.attendance.map((a) => [
          a.tanggal,
          a.nisDemo || a.nis,
          a.namaSantri,
          a.kelas,
          a.mapel || 'Harian',
          a.status,
          a.keterangan,
        ]),
        `Laporan-Absensi-SDIQU-${stamp}.pdf`
      );
      return;
    case 'penilaian':
      runTable(
        'LAPORAN REKAP NILAI AKHIR SANTRI',
        [['NIS', 'Nama Santri', 'Kelas', 'Mapel', 'Harian', 'Tugas', 'PTS', 'PAS', 'Tahfidz', 'Akhir', 'Pred']],
        data.grades.map((g) => [
          g.nisDemo || g.nis,
          g.namaSantri,
          g.kelas,
          g.mapel,
          g.formatif,
          g.tugas ?? g.formatif,
          g.sts,
          g.sas,
          g.tahfidz,
          g.nilaiAkhir,
          g.predikat,
        ]),
        `Laporan-Nilai-SDIQU-${stamp}.pdf`
      );
      return;
    case 'guru':
      runTable(
        'LAPORAN ADMINISTRASI & KELENGKAPAN BERKAS GURU',
        [['NIP', 'Nama Pendidik', 'Jabatan', 'Mapel Utama', 'Kelas Ampu', 'Berkas (%)', 'Status']],
        data.teachers.map((t) => [
          t.nipDemo || t.nip,
          t.nama,
          t.jabatan,
          t.mapelUtama,
          t.kelasAmpu,
          `${t.kelengkapanBerkas}%`,
          t.statusAktif !== false ? 'Aktif' : 'Arsip',
        ]),
        `Laporan-Administrasi-Guru-SDIQU-${stamp}.pdf`
      );
      return;
    case 'monitoring':
      runTable(
        'LAPORAN MONITORING & SUPERVISI KURIKULUM',
        [['Guru', 'Kelas', 'Jurnal', 'Absensi', 'Nilai', 'Perangkat', 'Rata2', 'Status', 'Tindak Lanjut']],
        data.monitoring.map((m) => [
          m.guru,
          m.kelas,
          `${m.jurnalHarian}%`,
          `${m.absensi}%`,
          `${m.penilaian}%`,
          `${m.perangkatAjar}%`,
          `${m.rataRata}%`,
          m.status,
          m.tindakLanjutStatus || 'Dalam Pendampingan',
        ]),
        `Laporan-Monitoring-SDIQU-${stamp}.pdf`
      );
      return;
    case 'program':
      runTable(
        'LAPORAN PROGRAM KERJA KURIKULUM',
        [['Nama Program', 'Kategori', 'Frekuensi', 'Periode', 'PJ', 'Progres', 'Status']],
        data.programs.map((p) => [
          p.namaProgram,
          p.kategori,
          p.frekuensi || 'Bulanan',
          p.periode,
          p.penanggungJawab,
          `${p.progres}%`,
          p.status,
        ]),
        `Laporan-Program-Kurikulum-SDIQU-${stamp}.pdf`
      );
      return;
    case 'kelas-6':
      runTable(
        'LAPORAN KELULUSAN & IJAZAH SANTRI KELAS 6',
        [['NIS', 'Nama Santri', 'Rombel', 'Tahfidz Akhir', 'Status Kelulusan', 'No. Ijazah', 'Pengambilan']],
        data.graduates.map((g) => {
          const dip = data.diplomas.find((d) => d.nisDemo === g.nisDemo);
          return [
            g.nisDemo,
            g.namaSantri,
            g.rombel,
            g.capaianAkhirTahfidz,
            g.statusKelulusan,
            dip?.nomorIjazahDemo || '-',
            dip?.statusPengambilan || 'Belum Diambil',
          ];
        }),
        `Laporan-Kelulusan-Ijazah-SDIQU-${stamp}.pdf`
      );
  }
}
