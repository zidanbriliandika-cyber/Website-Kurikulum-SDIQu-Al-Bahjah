import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarRange,
  CheckCircle2,
  Edit3,
  Plus,
  RotateCcw,
  Users,
} from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type {
  AcademicYearItem,
  RoleProfile,
  SchoolClassItem,
  StudentMasterItem,
  UserAccountRecord,
} from '../types/curriculum.ts';
import {
  DemoNoticeStrip,
  EmptyPanel,
  ErrorPanel,
  KpiMetricTile,
  LoadingPanel,
  ModalDialog,
  StatusText,
} from '../components/ui/DataState.tsx';

export function DatabaseKelasPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [classes, setClasses] = useState<SchoolClassItem[]>([]);
  const [students, setStudents] = useState<StudentMasterItem[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearItem[]>([]);
  const [teachers, setTeachers] = useState<UserAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'kelas' | 'tahun'>('kelas');

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [detailClass, setDetailClass] = useState<SchoolClassItem | null>(null);
  const [yearModalOpen, setYearModalOpen] = useState(false);

  const [classForm, setClassForm] = useState({
    namaKelas: 'Kelas 1A',
    tingkat: 1,
    rombel: '1A',
    waliKelasUid: uid,
    waliKelasNama: roleProfile.displayName,
    tahunAjaranId: '',
    tahunPelajaran: '2026/2027',
    kapasitas: 28,
    statusKelas: 'Aktif' as 'Aktif' | 'Arsip',
  });

  const [yearForm, setYearForm] = useState({
    tahunPelajaran: '2027/2028',
    semester: 'Ganjil' as 'Ganjil' | 'Genap',
    isActive: false,
  });

  const canMutate = roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [cls, stu, years, staff] = await Promise.all([
        firestoreService.listClasses(roleProfile.role, uid),
        firestoreService.listStudents(roleProfile.role, uid),
        firestoreService.listAcademicYears(roleProfile.role, uid),
        canMutate
          ? firestoreService.listTargetTeachers(roleProfile.role, uid, roleProfile.displayName)
          : Promise.resolve([]),
      ]);
      setClasses(cls);
      setStudents(stu);
      setAcademicYears(years);
      setTeachers(staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat database kelas dan tahun pelajaran.');
    } finally {
      setLoading(false);
    }
  }, [canMutate, roleProfile.displayName, roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeYear = useMemo(
    () => academicYears.find((y) => y.isActive) ?? academicYears[0],
    [academicYears]
  );

  const openCreateClass = () => {
    const defaultTeacher = teachers.find((t) => t.role === 'Guru') ?? teachers[0];
    setEditingClassId(null);
    setClassForm({
      namaKelas: 'Kelas 5A',
      tingkat: 5,
      rombel: '5A',
      waliKelasUid: defaultTeacher?.uid ?? uid,
      waliKelasNama: defaultTeacher?.displayName ?? roleProfile.displayName,
      tahunAjaranId: activeYear?.id ?? 'tp-2026-2027',
      tahunPelajaran: activeYear?.tahunPelajaran ?? '2026/2027',
      kapasitas: 28,
      statusKelas: 'Aktif',
    });
    setClassModalOpen(true);
  };

  const openEditClass = (c: SchoolClassItem) => {
    setEditingClassId(c.id);
    setClassForm({
      namaKelas: c.namaKelas,
      tingkat: c.tingkat,
      rombel: c.rombel,
      waliKelasUid: c.waliKelasUid,
      waliKelasNama: c.waliKelasNama,
      tahunAjaranId: c.tahunAjaranId,
      tahunPelajaran: c.tahunPelajaran || '2026/2027',
      kapasitas: c.kapasitas,
      statusKelas: c.statusKelas === 'Arsip' ? 'Arsip' : 'Aktif',
    });
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingClassId) {
        await firestoreService.updateSchoolClass(editingClassId, classForm);
        setClasses((prev) =>
          prev.map((c) => (c.id === editingClassId ? { ...c, ...classForm } : c))
        );
      } else {
        const created = await firestoreService.createSchoolClass(uid, classForm);
        setClasses((prev) => [created, ...prev]);
      }
      setClassModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data kelas.');
    }
  };

  const handleToggleClassArchive = async (c: SchoolClassItem) => {
    const nextStatus: 'Aktif' | 'Arsip' = c.statusKelas === 'Arsip' ? 'Aktif' : 'Arsip';
    try {
      await firestoreService.updateSchoolClass(c.id, { statusKelas: nextStatus });
      setClasses((prev) =>
        prev.map((item) => (item.id === c.id ? { ...item, statusKelas: nextStatus } : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status kelas.');
    }
  };

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await firestoreService.createAcademicYear(yearForm);
      setAcademicYears((prev) => [created, ...prev]);
      setYearModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan tahun pelajaran.');
    }
  };

  const handleActivateYear = async (target: AcademicYearItem) => {
    try {
      await Promise.all(
        academicYears.map((y) =>
          firestoreService.updateAcademicYearActive(y.id, y.id === target.id)
        )
      );
      setAcademicYears((prev) => prev.map((y) => ({ ...y, isActive: y.id === target.id })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan tahun pelajaran.');
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const activeClassesCount = classes.filter((c) => c.statusKelas !== 'Arsip').length;
  const activeStudentsCount = students.filter((s) => s.statusAktif !== false).length;
  const totalCapacity = classes
    .filter((c) => c.statusKelas !== 'Arsip')
    .reduce((acc, c) => acc + (c.kapasitas || 0), 0);

  const detailClassStudents = detailClass
    ? students.filter(
        (s) =>
          (s.classId === detailClass.id || s.kelasNama === detailClass.namaKelas) &&
          s.statusAktif !== false
      )
    : [];

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Database Kelas & Tahun Pelajaran" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <KpiMetricTile label="Rombel Kelas Aktif" value={activeClassesCount} subtext={`${classes.length} total dokumen kelas`} />
        <KpiMetricTile label="Santri Aktif" value={activeStudentsCount} subtext="Terpetakan ke rombel kelas" />
        <KpiMetricTile label="Total Kapasitas" value={totalCapacity} subtext="Daya tampung rombel aktif" />
        <KpiMetricTile
          label="Tahun Pelajaran Aktif"
          value={activeYear ? `${activeYear.tahunPelajaran}` : 'Belum Diset'}
          subtext={activeYear ? `Semester ${activeYear.semester}` : 'Tambahkan tahun pelajaran'}
          accent="gold"
        />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 sm:flex-row sm:items-center">
          <div className="inline-flex rounded-lg border border-[#DCE8E1] bg-[#F8FBF9] p-1">
            <button
              type="button"
              onClick={() => setTab('kelas')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === 'kelas'
                  ? 'bg-[#0E4B35] text-white'
                  : 'text-[#3C564A] hover:text-[#0E4B35]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Daftar Kelas & Rombel
            </button>
            <button
              type="button"
              onClick={() => setTab('tahun')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === 'tahun'
                  ? 'bg-[#0E4B35] text-white'
                  : 'text-[#3C564A] hover:text-[#0E4B35]'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              Tahun Pelajaran
            </button>
          </div>

          {canMutate && (
            <div className="flex flex-wrap gap-2">
              {tab === 'kelas' ? (
                <button
                  type="button"
                  onClick={openCreateClass}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626]"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Kelas
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setYearModalOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626]"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Tahun Pelajaran
                </button>
              )}
            </div>
          )}
        </div>

        {tab === 'kelas' ? (
          classes.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel
                title="Belum Ada Data Kelas"
                description="Tambahkan rombongan belajar agar santri, absensi, dan penilaian dapat dikaitkan."
                actionLabel={canMutate ? 'Tambah Kelas Pertama' : undefined}
                onAction={canMutate ? openCreateClass : undefined}
              />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">Nama Kelas</th>
                    <th className="py-3 px-3">Jenjang / Rombel</th>
                    <th className="py-3 px-3">Wali Kelas</th>
                    <th className="py-3 px-3">Tahun Pelajaran</th>
                    <th className="py-3 px-3 text-right">Santri / Kapasitas</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {classes.map((c) => {
                    const count = students.filter(
                      (s) =>
                        (s.classId === c.id || s.kelasNama === c.namaKelas) && s.statusAktif !== false
                    ).length;
                    const isArsip = c.statusKelas === 'Arsip';
                    return (
                      <tr key={c.id} className="hover:bg-[#F8FBF9]">
                        <td className="py-3 pr-3 font-semibold text-[#0E4B35]">{c.namaKelas}</td>
                        <td className="py-3 px-3 text-xs text-[#4C6459]">
                          Kelas {c.tingkat} · Rombel {c.rombel}
                        </td>
                        <td className="py-3 px-3 text-xs font-medium text-[#11221B]">
                          {c.waliKelasNama}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-[#5B7569]">
                          {c.tahunPelajaran || '2026/2027'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums font-semibold text-[#0E4B35]">
                          {count} / {c.kapasitas}
                        </td>
                        <td className="py-3 px-3">
                          <StatusText status={isArsip ? 'Arsip' : 'Aktif'} />
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailClass(c)}
                              className="inline-flex h-8 items-center gap-1 rounded border border-[#CFE0D6] px-2.5 text-xs font-semibold text-[#0E4B35] hover:bg-[#F3F8F5]"
                            >
                              Santri ({count})
                            </button>
                            {canMutate && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditClass(c)}
                                  className="inline-flex h-8 items-center gap-1 rounded border border-[#E7D8B1] bg-[#FBF6E8] px-2.5 text-xs font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleClassArchive(c)}
                                  title={isArsip ? 'Aktifkan Kelas' : 'Arsipkan Kelas'}
                                  className="inline-flex h-8 items-center rounded border border-[#DCE8E1] px-2 text-xs text-[#4C6459] hover:bg-[#F1F7F4]"
                                >
                                  {isArsip ? (
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  ) : (
                                    <Archive className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">Tahun Pelajaran</th>
                  <th className="py-3 px-3">Semester</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Pengaturan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {academicYears.map((y) => (
                  <tr key={y.id} className="hover:bg-[#F8FBF9]">
                    <td className="py-3 pr-3 font-mono text-sm font-semibold text-[#0E4B35]">
                      {y.tahunPelajaran}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#4C6459]">{y.semester}</td>
                    <td className="py-3 px-3">
                      <StatusText status={y.isActive ? 'Aktif' : 'Nonaktif'} />
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {canMutate && !y.isActive && (
                        <button
                          type="button"
                          onClick={() => void handleActivateYear(y)}
                          className="inline-flex h-8 items-center gap-1 rounded border border-[#CFE0D6] px-3 text-xs font-semibold text-[#0E4B35] hover:bg-[#E9F3ED]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Tetapkan Aktif
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Kelas */}
      <ModalDialog
        open={classModalOpen}
        title={editingClassId ? 'Perbarui Data Kelas' : 'Tambah Kelas Baru'}
        subtitle="Tetapkan wali kelas, tingkat, tahun pelajaran, dan kapasitas rombel."
        onClose={() => setClassModalOpen(false)}
      >
        <form onSubmit={handleSaveClass} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Kelas</label>
              <input
                type="text"
                value={classForm.namaKelas}
                onChange={(e) => setClassForm({ ...classForm, namaKelas: e.target.value })}
                placeholder="Contoh: Kelas 4A"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tingkat (1–6)</label>
              <input
                type="number"
                min={1}
                max={6}
                value={classForm.tingkat}
                onChange={(e) => setClassForm({ ...classForm, tingkat: Number(e.target.value) })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kode Rombel</label>
              <input
                type="text"
                value={classForm.rombel}
                onChange={(e) => setClassForm({ ...classForm, rombel: e.target.value })}
                placeholder="4A"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Wali Kelas (Akun Guru)</label>
            <select
              value={classForm.waliKelasUid}
              onChange={(e) => {
                const picked = teachers.find((t) => t.uid === e.target.value);
                setClassForm({
                  ...classForm,
                  waliKelasUid: e.target.value,
                  waliKelasNama: picked?.displayName ?? classForm.waliKelasNama,
                });
              }}
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            >
              {teachers.map((t) => (
                <option key={t.uid} value={t.uid}>
                  {t.displayName} ({t.role})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tahun Pelajaran</label>
              <select
                value={classForm.tahunAjaranId}
                onChange={(e) => {
                  const y = academicYears.find((item) => item.id === e.target.value);
                  setClassForm({
                    ...classForm,
                    tahunAjaranId: e.target.value,
                    tahunPelajaran: y ? `${y.tahunPelajaran} (${y.semester})` : classForm.tahunPelajaran,
                  });
                }}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.tahunPelajaran} — {y.semester}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kapasitas Santri</label>
              <input
                type="number"
                min={1}
                max={60}
                value={classForm.kapasitas}
                onChange={(e) => setClassForm({ ...classForm, kapasitas: Number(e.target.value) })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setClassModalOpen(false)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626]"
            >
              {editingClassId ? 'Simpan Perubahan' : 'Simpan Kelas'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Tambah Tahun Pelajaran */}
      <ModalDialog
        open={yearModalOpen}
        title="Tambah Tahun Pelajaran"
        subtitle="Tambahkan periode semester baru ke koleksi academic_years."
        onClose={() => setYearModalOpen(false)}
      >
        <form onSubmit={handleCreateYear} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tahun Pelajaran</label>
              <input
                type="text"
                value={yearForm.tahunPelajaran}
                onChange={(e) => setYearForm({ ...yearForm, tahunPelajaran: e.target.value })}
                placeholder="2027/2028"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Semester</label>
              <select
                value={yearForm.semester}
                onChange={(e) => setYearForm({ ...yearForm, semester: e.target.value as 'Ganjil' | 'Genap' })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#0E4B35]">
            <input
              type="checkbox"
              checked={yearForm.isActive}
              onChange={(e) => setYearForm({ ...yearForm, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-[#CFE0D6]"
            />
            <span>Tandai langsung sebagai tahun pelajaran aktif</span>
          </label>

          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setYearModalOpen(false)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626]"
            >
              Simpan Tahun Pelajaran
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Daftar Santri per Kelas */}
      <ModalDialog
        open={Boolean(detailClass)}
        title={`Daftar Santri — ${detailClass?.namaKelas || ''}`}
        subtitle={`Wali Kelas: ${detailClass?.waliKelasNama || '-'} · Kapasitas ${detailClass?.kapasitas || 0} santri`}
        onClose={() => setDetailClass(null)}
      >
        {detailClassStudents.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#557063]">
            Belum ada santri aktif yang terhubung ke kelas ini.
          </p>
        ) : (
          <div className="divide-y divide-[#EDF4EF]">
            {detailClassStudents.map((st, idx) => (
              <div key={st.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[#0E4B35]">
                    {idx + 1}. {st.namaSantri}
                  </p>
                  <p className="font-mono text-[11px] text-[#5B7569]">NIS: {st.nisDemo}</p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#4C6459]">
                  {st.jenisKelamin === 'L' ? 'Putra' : 'Putri'}
                </span>
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
