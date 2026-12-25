import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Filter, Plus, Printer } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { LaporanItem, RoleProfile } from '../types/curriculum.ts';
import {
  exportExcelDataset,
  exportPdfReport,
  filterDataset,
  type ExcelExportKey,
  type LiveCurriculumDataset,
  type PdfReportKey,
  type ReportFilterState,
} from '../utils/reportExport.ts';
import {
  DemoNoticeStrip,
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  ModalDialog,
  StatusText,
} from '../components/ui/DataState.tsx';

const EXCEL_CARDS: { key: ExcelExportKey; title: string; desc: string }[] = [
  { key: 'guru', title: 'Data Guru (.xlsx)', desc: 'Biodata kepegawaian & kelengkapan 5 berkas' },
  { key: 'santri', title: 'Database Santri (.xlsx)', desc: 'Master santri sesuai kewenangan privasi' },
  { key: 'kelas', title: 'Data Kelas (.xlsx)', desc: 'Rombel, wali kelas, jumlah santri & kapasitas' },
  { key: 'jurnal', title: 'Jurnal Pembelajaran (.xlsx)', desc: 'Materi, kegiatan, metode, kendala & verifikasi' },
  { key: 'absensi', title: 'Rekap Absensi (.xlsx)', desc: 'Catatan hadir, izin, sakit, alpha per mapel' },
  { key: 'penilaian', title: 'Rekap Penilaian (.xlsx)', desc: 'Harian, Tugas, PTS, PAS, Tahfidz & Nilai Akhir' },
  { key: 'admin-pembelajaran', title: 'Perangkat Ajar (.xlsx)', desc: 'ATP, Modul Ajar, Prota, Promes, KKTP, Silabus' },
  { key: 'monitoring', title: 'Monitoring Supervisi (.xlsx)', desc: 'Skor supervisi & status tindak lanjut' },
  { key: 'kelas-6', title: 'Data Kelas 6 Multi-Sheet (.xlsx)', desc: '5 sheet: Santri, US, TKA, Kelulusan, Ijazah' },
];

const PDF_CARDS: { key: PdfReportKey; title: string; desc: string }[] = [
  { key: 'jurnal', title: 'Laporan Jurnal Pembelajaran', desc: 'Format kop resmi & status verifikasi' },
  { key: 'absensi', title: 'Laporan Rekap Absensi', desc: 'Kehadiran santri per periode & mapel' },
  { key: 'penilaian', title: 'Laporan Rekap Nilai Santri', desc: 'Leger nilai akhir & predikat' },
  { key: 'guru', title: 'Laporan Administrasi Guru', desc: 'Persentase berkas wajib pendidik' },
  { key: 'monitoring', title: 'Laporan Monitoring Kurikulum', desc: 'Hasil supervisi & tindak lanjut' },
  { key: 'program', title: 'Laporan Program Kurikulum', desc: 'Progres program Qurani & mutu' },
  { key: 'kelas-6', title: 'Laporan Kelulusan & Ijazah', desc: 'Sidang kelulusan & status ijazah kelas 6' },
];

export function LaporanPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [items, setItems] = useState<LaporanItem[]>([]);
  const [dataset, setDataset] = useState<LiveCurriculumDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kategori, setKategori] = useState('Semua');
  const [modalOpen, setModalOpen] = useState(false);

  const [filters, setFilters] = useState<ReportFilterState>({
    tanggalDari: '',
    tanggalSampai: '',
    kelas: 'Semua',
    guru: 'Semua',
    mapel: 'Semua',
    tahunAjaran: '2026/2027',
  });

  const [form, setForm] = useState({
    judul: '',
    kategori: 'Jurnal' as LaporanItem['kategori'],
    periode: 'Desember 2026',
    format: 'PDF' as LaporanItem['format'],
  });

  const canCreateReport = roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [
        laporanList,
        teachers,
        students,
        classes,
        journals,
        attendance,
        grades,
        learningDocs,
        monitoring,
        programs,
        kelas6,
        usResults,
        tkaResults,
        graduates,
        diplomas,
      ] = await Promise.all([
        firestoreService.listLaporan(roleProfile.role, uid),
        firestoreService.listAdminGuru(roleProfile.role, uid),
        firestoreService.listStudents(roleProfile.role, uid),
        firestoreService.listClasses(roleProfile.role, uid),
        firestoreService.listJurnal(roleProfile.role, uid),
        firestoreService.listAbsensi(roleProfile.role, uid),
        firestoreService.listPenilaian(roleProfile.role, uid),
        firestoreService.listAdminPembelajaran(roleProfile.role, uid),
        firestoreService.listMonitoring(roleProfile.role, uid),
        firestoreService.listPrograms(roleProfile.role, uid),
        firestoreService.listKelas6(roleProfile.role, uid),
        firestoreService.listUsResults(roleProfile.role, uid),
        firestoreService.listTkaResults(roleProfile.role, uid),
        firestoreService.listGraduates(roleProfile.role, uid),
        firestoreService.listDiplomas(roleProfile.role, uid),
      ]);
      setItems(laporanList);
      setDataset({
        teachers,
        students,
        classes,
        journals,
        attendance,
        grades,
        learningDocs,
        monitoring,
        programs,
        kelas6,
        usResults,
        tkaResults,
        graduates,
        diplomas,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pusat laporan Firestore.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredReports = useMemo(() => {
    return items.filter((item) => kategori === 'Semua' || item.kategori === kategori);
  }, [items, kategori]);

  const filteredLive = useMemo(
    () => (dataset ? filterDataset(dataset, filters) : null),
    [dataset, filters]
  );

  const classOptions = useMemo(() => {
    if (!dataset) return ['Semua'];
    const set = new Set<string>(['Semua']);
    dataset.classes.forEach((c) => set.add(c.namaKelas));
    dataset.journals.forEach((j) => set.add(j.kelas));
    return Array.from(set);
  }, [dataset]);

  const guruOptions = useMemo(() => {
    if (!dataset) return ['Semua'];
    const set = new Set<string>(['Semua']);
    dataset.teachers.forEach((t) => set.add(t.nama));
    dataset.journals.forEach((j) => set.add(j.guru));
    return Array.from(set);
  }, [dataset]);

  const mapelOptions = useMemo(() => {
    if (!dataset) return ['Semua'];
    const set = new Set<string>(['Semua']);
    dataset.journals.forEach((j) => set.add(j.mapel));
    dataset.grades.forEach((g) => set.add(g.mapel));
    return Array.from(set);
  }, [dataset]);

  const handleExportReportRow = (report: LaporanItem) => {
    if (!dataset) return;
    const mapKey: Record<LaporanItem['kategori'], { xlsx: ExcelExportKey; pdf: PdfReportKey }> = {
      Jurnal: { xlsx: 'jurnal', pdf: 'jurnal' },
      Absensi: { xlsx: 'absensi', pdf: 'absensi' },
      Penilaian: { xlsx: 'penilaian', pdf: 'penilaian' },
      Monitoring: { xlsx: 'monitoring', pdf: 'monitoring' },
      Program: { xlsx: 'guru', pdf: 'program' },
      'Kelas 6': { xlsx: 'kelas-6', pdf: 'kelas-6' },
    };
    const target = mapKey[report.kategori];
    if (report.format === 'XLSX') {
      exportExcelDataset(target.xlsx, dataset, filters, roleProfile);
    } else {
      exportPdfReport(target.pdf, dataset, filters, roleProfile);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await firestoreService.createLaporan(uid, form);
      setItems((prev) => [created, ...prev]);
      setModalOpen(false);
      setForm((prev) => ({ ...prev, judul: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat laporan di Firestore.');
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Pusat Ekspor Excel, PDF & Arsip Laporan" />

      {/* Global Filter Bar */}
      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF4EF] pb-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#0E4B35]" />
            <h3 className="font-display text-sm font-bold text-[#0E4B35]">
              Filter Parameter Laporan (Live Cloud Firestore)
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              setFilters({
                tanggalDari: '',
                tanggalSampai: '',
                kelas: 'Semua',
                guru: 'Semua',
                mapel: 'Semua',
                tahunAjaran: '2026/2027',
              })
            }
            className="text-xs font-semibold text-[#9F7215] hover:underline"
          >
            Reset Filter
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#4C6459]">Dari Tanggal</label>
            <input
              type="date"
              value={filters.tanggalDari}
              onChange={(e) => setFilters({ ...filters, tanggalDari: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-2.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#4C6459]">Sampai Tanggal</label>
            <input
              type="date"
              value={filters.tanggalSampai}
              onChange={(e) => setFilters({ ...filters, tanggalSampai: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-2.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#4C6459]">Kelas</label>
            <select
              value={filters.kelas}
              onChange={(e) => setFilters({ ...filters, kelas: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-2.5 text-xs"
            >
              {classOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#4C6459]">Guru</label>
            <select
              value={filters.guru}
              onChange={(e) => setFilters({ ...filters, guru: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-2.5 text-xs"
            >
              {guruOptions.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#4C6459]">Mata Pelajaran</label>
            <select
              value={filters.mapel}
              onChange={(e) => setFilters({ ...filters, mapel: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-2.5 text-xs"
            >
              {mapelOptions.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#4C6459]">Tahun Pelajaran</label>
            <input
              type="text"
              value={filters.tahunAjaran}
              onChange={(e) => setFilters({ ...filters, tahunAjaran: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-2.5 text-xs"
            />
          </div>
        </div>

        {filteredLive && (
          <div className="mt-3 flex flex-wrap gap-4 border-t border-[#EDF4EF] pt-3 text-[11px] text-[#557063]">
            <span>Guru: <strong className="text-[#0E4B35]">{filteredLive.teachers.length}</strong></span>
            <span>Santri: <strong className="text-[#0E4B35]">{filteredLive.students.length}</strong></span>
            <span>Jurnal: <strong className="text-[#0E4B35]">{filteredLive.journals.length}</strong></span>
            <span>Absensi: <strong className="text-[#0E4B35]">{filteredLive.attendance.length}</strong></span>
            <span>Nilai: <strong className="text-[#0E4B35]">{filteredLive.grades.length}</strong></span>
            <span>Supervisi: <strong className="text-[#0E4B35]">{filteredLive.monitoring.length}</strong></span>
          </div>
        )}
      </div>

      {/* Ekspor Excel (.xlsx) & PDF Resmi */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#DCE8E1] bg-white p-5">
          <div className="flex items-center gap-2 border-b border-[#EDF4EF] pb-3">
            <FileSpreadsheet className="h-4 w-4 text-[#0E4B35]" />
            <div>
              <h3 className="font-display text-sm font-bold text-[#0E4B35]">
                Ekspor Dataset Excel (.xlsx)
              </h3>
              <p className="text-[11px] text-[#557063]">
                9 format workbook terstruktur langsung dari koleksi Firestore aktif.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {EXCEL_CARDS.map((card) => (
              <button
                key={card.key}
                type="button"
                disabled={!roleProfile.canExport || !dataset}
                onClick={() => dataset && exportExcelDataset(card.key, dataset, filters, roleProfile)}
                className="flex items-start justify-between gap-2 rounded-lg border border-[#DCE8E1] bg-[#FAFDFB] p-3 text-left transition-colors hover:border-[#0E4B35] hover:bg-[#E9F3ED] disabled:opacity-50"
              >
                <div>
                  <p className="text-xs font-bold text-[#0E4B35]">{card.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#557063]">{card.desc}</p>
                </div>
                <Download className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0E4B35]" />
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#DCE8E1] bg-white p-5">
          <div className="flex items-center gap-2 border-b border-[#EDF4EF] pb-3">
            <FileText className="h-4 w-4 text-[#9F7215]" />
            <div>
              <h3 className="font-display text-sm font-bold text-[#0E4B35]">
                Unduh Laporan PDF Resmi (.pdf)
              </h3>
              <p className="text-[11px] text-[#557063]">
                7 laporan lengkap dengan kop resmi Yayasan & SDIQu Al-Bahjah.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PDF_CARDS.map((card) => (
              <button
                key={card.key}
                type="button"
                disabled={!roleProfile.canExport || !dataset}
                onClick={() => dataset && exportPdfReport(card.key, dataset, filters, roleProfile)}
                className="flex items-start justify-between gap-2 rounded-lg border border-[#E7D8B1] bg-[#FDFBF5] p-3 text-left transition-colors hover:border-[#C99A2E] hover:bg-[#FBF6E8] disabled:opacity-50"
              >
                <div>
                  <p className="text-xs font-bold text-[#0E4B35]">{card.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#557063]">{card.desc}</p>
                </div>
                <Download className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9F7215]" />
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Arsip Dokumen Laporan Tersimpan */}
      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
            {['Semua', 'Jurnal', 'Absensi', 'Penilaian', 'Monitoring', 'Program', 'Kelas 6'].map((kat) => (
              <button
                key={kat}
                type="button"
                onClick={() => setKategori(kat)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  kategori === kat ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
                }`}
              >
                {kat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {canCreateReport && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="no-print inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Catat Arsip Laporan
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex h-10 items-center gap-2 rounded-lg border border-[#CFE0D6] bg-white px-4 text-xs font-semibold text-[#0E4B35] hover:bg-[#F3F8F5] whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              Cetak Halaman
            </button>
          </div>
        </div>

        {filteredReports.length === 0 ? (
          <div className="mt-4">
            <EmptyPanel
              title="Belum Ada Dokumen Arsip Laporan"
              description="Gunakan panel ekspor Excel & PDF di atas atau catat dokumen laporan resmi baru."
              actionLabel={canCreateReport && items.length === 0 ? 'Buat Arsip Laporan' : 'Tampilkan Semua'}
              onAction={() => {
                if (canCreateReport && items.length === 0) setModalOpen(true);
                else setKategori('Semua');
              }}
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">Kode</th>
                  <th className="py-3 px-3">Judul Laporan</th>
                  <th className="py-3 px-3">Kategori & Periode</th>
                  <th className="py-3 px-3">Format</th>
                  <th className="py-3 px-3">Diperbarui</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {filteredReports.map((lap) => (
                  <tr key={lap.id} className="hover:bg-[#F8FBF9]">
                    <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#5B7569]">{lap.kode}</td>
                    <td className="py-3 px-3 font-semibold text-[#11221B]">{lap.judul}</td>
                    <td className="py-3 px-3 text-xs text-[#4C6459]">
                      <span className="font-semibold text-[#0E4B35]">{lap.kategori}</span> · {lap.periode}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-[#9F7215]">{lap.format}</td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-[#5B7569]">
                      {lap.terakhirDibuat}
                    </td>
                    <td className="py-3 px-3"><StatusText status={lap.status} /></td>
                    <td className="py-3 pl-3 text-right">
                      {roleProfile.canExport ? (
                        <button
                          type="button"
                          onClick={() => handleExportReportRow(lap)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFE0D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4B35] hover:bg-[#E9F3ED] whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Unduh {lap.format}
                        </button>
                      ) : (
                        <span className="text-xs text-[#6B8478]">Hanya Lihat</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog
        open={modalOpen}
        title="Catat Arsip Laporan Kurikulum"
        subtitle="Dokumen rekapitulasi disimpan ke koleksi reports."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Judul Laporan</label>
            <input
              type="text"
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              placeholder="Contoh: Rekap Kehadiran & Tahfidz Akhir Semester"
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kategori</label>
              <select
                value={form.kategori}
                onChange={(e) => setForm({ ...form, kategori: e.target.value as LaporanItem['kategori'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                {['Jurnal', 'Absensi', 'Penilaian', 'Monitoring', 'Program', 'Kelas 6'].map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Periode</label>
              <input
                type="text"
                value={form.periode}
                onChange={(e) => setForm({ ...form, periode: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Format</label>
              <select
                value={form.format}
                onChange={(e) => setForm({ ...form, format: e.target.value as LaporanItem['format'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="PDF">PDF</option>
                <option value="XLSX">XLSX</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626]"
            >
              Buat Laporan
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
