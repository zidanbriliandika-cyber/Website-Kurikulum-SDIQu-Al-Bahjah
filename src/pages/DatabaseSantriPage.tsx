import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Edit3, Eye, Plus, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { RoleProfile, SchoolClassItem, StudentMasterItem } from '../types/curriculum.ts';
import {
  DemoNoticeStrip,
  EmptyPanel,
  ErrorPanel,
  KpiMetricTile,
  LoadingPanel,
  ModalDialog,
  StatusText,
} from '../components/ui/DataState.tsx';

interface StudentFormState {
  nisDemo: string;
  nisnDemo: string;
  namaSantri: string;
  classId: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  alamat: string;
  namaOrtu: string;
  pekerjaanOrtu: string;
  kontakOrtu: string;
  statusAktif: boolean;
}

const EMPTY_FORM: StudentFormState = {
  nisDemo: '',
  nisnDemo: '',
  namaSantri: '',
  classId: '',
  jenisKelamin: 'L',
  tempatLahir: '',
  tanggalLahir: '',
  alamat: '',
  namaOrtu: '',
  pekerjaanOrtu: '',
  kontakOrtu: '',
  statusAktif: true,
};

export function DatabaseSantriPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [students, setStudents] = useState<StudentMasterItem[]>([]);
  const [classes, setClasses] = useState<SchoolClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Arsip'>('Aktif');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailStudent, setDetailStudent] = useState<StudentMasterItem | null>(null);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);

  const canMutate = roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [studentRows, classRows] = await Promise.all([
        firestoreService.listStudents(roleProfile.role, uid),
        firestoreService.listClasses(roleProfile.role, uid),
      ]);
      setStudents(studentRows);
      setClasses(classRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat database santri.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeClasses = useMemo(
    () => classes.filter((c) => c.statusKelas !== 'Arsip'),
    [classes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesQuery =
        !q ||
        s.namaSantri.toLowerCase().includes(q) ||
        s.nisDemo.toLowerCase().includes(q) ||
        (s.nisnDemo || '').toLowerCase().includes(q) ||
        s.kelasNama.toLowerCase().includes(q);
      const matchesClass = classFilter === 'Semua' || s.classId === classFilter || s.kelasNama === classFilter;
      const isAct = s.statusAktif !== false;
      const matchesStatus =
        statusFilter === 'Semua' || (statusFilter === 'Aktif' ? isAct : !isAct);
      return matchesQuery && matchesClass && matchesStatus;
    });
  }, [students, search, classFilter, statusFilter]);

  const openCreateModal = () => {
    const defaultClass = activeClasses[0] ?? classes[0];
    setEditingId(null);
    setFormError(null);
    setForm({
      ...EMPTY_FORM,
      classId: defaultClass?.id ?? '',
    });
    setFormModalOpen(true);
  };

  const openEditModal = (s: StudentMasterItem) => {
    setEditingId(s.id);
    setFormError(null);
    setForm({
      nisDemo: s.nisDemo || '',
      nisnDemo: s.nisnDemo || '',
      namaSantri: s.namaSantri || '',
      classId: s.classId || activeClasses[0]?.id || '',
      jenisKelamin: s.jenisKelamin === 'P' ? 'P' : 'L',
      tempatLahir: s.tempatLahir || '',
      tanggalLahir: s.tanggalLahir || '',
      alamat: s.alamat || '',
      namaOrtu: s.namaOrtu || '',
      pekerjaanOrtu: s.pekerjaanOrtu || '',
      kontakOrtu: s.kontakOrtu || '',
      statusAktif: s.statusAktif !== false,
    });
    setFormModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClass = classes.find((c) => c.id === form.classId);
    if (!targetClass) {
      setFormError('Silakan buat atau pilih data kelas terlebih dahulu di modul Database Kelas.');
      return;
    }

    try {
      setSaving(true);
      setFormError(null);
      if (editingId) {
        await firestoreService.updateStudent(editingId, {
          ...form,
          kelasNama: targetClass.namaKelas,
          waliKelasUid: targetClass.waliKelasUid,
        });
        setStudents((prev) =>
          prev.map((item) =>
            item.id === editingId
              ? {
                  ...item,
                  ...form,
                  kelasNama: targetClass.namaKelas,
                  waliKelasUid: targetClass.waliKelasUid,
                }
              : item
          )
        );
      } else {
        const created = await firestoreService.createStudent(uid, {
          ...form,
          kelasNama: targetClass.namaKelas,
          waliKelasUid: targetClass.waliKelasUid,
        });
        setStudents((prev) => [created, ...prev]);
      }
      setFormModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data santri.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (s: StudentMasterItem) => {
    const nextActive = s.statusAktif === false;
    try {
      await firestoreService.updateStudent(s.id, { statusAktif: nextActive });
      setStudents((prev) =>
        prev.map((item) => (item.id === s.id ? { ...item, statusAktif: nextActive } : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status santri.');
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const totalAktif = students.filter((s) => s.statusAktif !== false).length;
  const totalPutra = students.filter((s) => s.statusAktif !== false && s.jenisKelamin === 'L').length;
  const totalPutri = students.filter((s) => s.statusAktif !== false && s.jenisKelamin === 'P').length;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Database Santri & Siswa" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile
          label="Santri Aktif Terdaftar"
          value={totalAktif}
          subtext={`${students.length} total arsip & aktif di koleksi students`}
        />
        <KpiMetricTile
          label="Santri Putra (L)"
          value={totalPutra}
          subtext="Terdistribusi di kelas aktif"
        />
        <KpiMetricTile
          label="Santri Putri (P)"
          value={totalPutri}
          subtext="Terdistribusi di kelas aktif"
          accent="gold"
        />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 lg:flex-row lg:items-center">
          <div>
            <h3 className="font-display text-base font-bold text-[#0E4B35]">
              Direktori Master Data Santri
            </h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#557063]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0E4B35]" />
              <span>
                {canMutate
                  ? 'Administrator & Waka Kurikulum dapat menambah, memperbarui, dan mengarsipkan santri.'
                  : 'Mode baca sesuai kewenangan peran. Data wali santri dilindungi.'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIS, NISN..."
                className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] pl-9 pr-3 text-xs text-[#11221B] placeholder:text-[#6B8478] focus:border-[#0E4B35] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-10 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-medium text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Semua">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.namaKelas}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'Semua' | 'Aktif' | 'Arsip')}
              className="h-10 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-medium text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Aktif">Status: Aktif</option>
              <option value="Arsip">Status: Arsip</option>
              <option value="Semua">Semua Status</option>
            </select>

            {canMutate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Tambah Santri
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyPanel
              title="Belum Ada Data Santri yang Cocok"
              description="Tambahkan data santri baru atau ubah kata kunci pencarian dan filter kelas."
              actionLabel={canMutate ? 'Tambah Santri Pertama' : undefined}
              onAction={canMutate ? openCreateModal : undefined}
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">NIS / NISN</th>
                  <th className="py-3 px-3">Nama Lengkap Santri</th>
                  <th className="py-3 px-3">L/P</th>
                  <th className="py-3 px-3">Kelas</th>
                  <th className="py-3 px-3">Wali Santri</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {filtered.map((s) => {
                  const isActive = s.statusAktif !== false;
                  return (
                    <tr key={s.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#4E695D]">
                        <p className="font-semibold text-[#0E4B35]">{s.nisDemo}</p>
                        {s.nisnDemo && <p className="text-[11px] text-[#6B8478]">NISN: {s.nisnDemo}</p>}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#11221B]">{s.namaSantri}</p>
                        {s.tempatLahir && (
                          <p className="text-xs text-[#5B7569]">
                            {s.tempatLahir}
                            {s.tanggalLahir ? `, ${s.tanggalLahir}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs font-semibold text-[#0E4B35]">
                        {s.jenisKelamin}
                      </td>
                      <td className="py-3 px-3 text-xs font-medium text-[#0E4B35]">{s.kelasNama}</td>
                      <td className="py-3 px-3 text-xs text-[#4C6459]">
                        <p className="font-medium text-[#11221B]">{s.namaOrtu || '-'}</p>
                        {canMutate && s.kontakOrtu && (
                          <p className="font-mono text-[11px] text-[#6B8478]">{s.kontakOrtu}</p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <StatusText status={isActive ? 'Aktif' : 'Arsip'} />
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailStudent(s)}
                            className="inline-flex h-8 items-center gap-1 rounded border border-[#CFE0D6] px-2.5 text-xs font-semibold text-[#0E4B35] hover:bg-[#F3F8F5]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </button>
                          {canMutate && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(s)}
                                className="inline-flex h-8 items-center gap-1 rounded border border-[#E7D8B1] bg-[#FBF6E8] px-2.5 text-xs font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleArchive(s)}
                                title={isActive ? 'Arsipkan Santri' : 'Aktifkan Kembali'}
                                className="inline-flex h-8 items-center gap-1 rounded border border-[#DCE8E1] px-2.5 text-xs font-semibold text-[#4C6459] hover:bg-[#F1F7F4]"
                              >
                                {isActive ? (
                                  <Archive className="h-3.5 w-3.5" />
                                ) : (
                                  <RotateCcw className="h-3.5 w-3.5" />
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
        )}
      </div>

      {/* Modal Tambah / Edit Santri */}
      <ModalDialog
        open={formModalOpen}
        title={editingId ? 'Perbarui Data Santri' : 'Tambah Santri Baru'}
        subtitle="Pastikan NIS dan NISN unik, serta pilih kelas aktif yang sesuai."
        onClose={() => setFormModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">NIS (Demo/Induk)</label>
              <input
                type="text"
                value={form.nisDemo}
                onChange={(e) => setForm({ ...form, nisDemo: e.target.value })}
                placeholder="Contoh: DEMO-260105"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">NISN (Opsional)</label>
              <input
                type="text"
                value={form.nisnDemo}
                onChange={(e) => setForm({ ...form, nisnDemo: e.target.value })}
                placeholder="10 digit NISN"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Lengkap Santri</label>
            <input
              type="text"
              value={form.namaSantri}
              onChange={(e) => setForm({ ...form, namaSantri: e.target.value })}
              placeholder="Nama santri sesuai dokumen"
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kelas Rombel</label>
              <select
                value={form.classId}
                onChange={(e) => setForm({ ...form, classId: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              >
                <option value="">-- Pilih Kelas --</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.namaKelas} ({c.waliKelasNama})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Jenis Kelamin</label>
              <select
                value={form.jenisKelamin}
                onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value as 'L' | 'P' })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tempat Lahir</label>
              <input
                type="text"
                value={form.tempatLahir}
                onChange={(e) => setForm({ ...form, tempatLahir: e.target.value })}
                placeholder="Cirebon"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tanggal Lahir</label>
              <input
                type="date"
                value={form.tanggalLahir}
                onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Alamat Domisili</label>
            <textarea
              rows={2}
              value={form.alamat}
              onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              placeholder="Alamat tempat tinggal santri"
              className="w-full rounded-lg border border-[#CFE0D6] px-3 py-2 text-sm focus:border-[#0E4B35] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Orang Tua / Wali</label>
              <input
                type="text"
                value={form.namaOrtu}
                onChange={(e) => setForm({ ...form, namaOrtu: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Pekerjaan Wali</label>
              <input
                type="text"
                value={form.pekerjaanOrtu}
                onChange={(e) => setForm({ ...form, pekerjaanOrtu: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">No. Telepon Wali</label>
              <input
                type="text"
                value={form.kontakOrtu}
                onChange={(e) => setForm({ ...form, kontakOrtu: e.target.value })}
                placeholder="08xx-xxxx-xxxx"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Santri'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Detail Santri */}
      <ModalDialog
        open={Boolean(detailStudent)}
        title={detailStudent?.namaSantri || 'Detail Santri'}
        subtitle={`NIS: ${detailStudent?.nisDemo || '-'} · ${detailStudent?.kelasNama || '-'}`}
        onClose={() => setDetailStudent(null)}
      >
        {detailStudent && (
          <div className="space-y-3 text-xs text-[#2B4338]">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E5EFE9] bg-[#F8FBF9] p-3.5">
              <div>
                <p className="text-[11px] text-[#5B7569]">NIS / NISN</p>
                <p className="mt-0.5 font-mono font-semibold text-[#0E4B35]">
                  {detailStudent.nisDemo} / {detailStudent.nisnDemo || '-'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#5B7569]">Jenis Kelamin & Status</p>
                <p className="mt-0.5 font-semibold text-[#0E4B35]">
                  {detailStudent.jenisKelamin === 'L' ? 'Putra (L)' : 'Putri (P)'} ·{' '}
                  {detailStudent.statusAktif !== false ? 'Aktif' : 'Arsip'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#5B7569]">Tempat, Tanggal Lahir</p>
                <p className="mt-0.5 font-medium">
                  {detailStudent.tempatLahir || '-'}
                  {detailStudent.tanggalLahir ? `, ${detailStudent.tanggalLahir}` : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#5B7569]">Kelas Rombel</p>
                <p className="mt-0.5 font-semibold text-[#0E4B35]">{detailStudent.kelasNama}</p>
              </div>
            </div>

            <div className="rounded-lg border border-[#E5EFE9] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B7569]">
                Alamat & Data Orang Tua / Wali
              </p>
              <dl className="mt-2 space-y-1.5">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5B7569]">Alamat</dt>
                  <dd className="text-right font-medium">{detailStudent.alamat || '-'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5B7569]">Nama Orang Tua / Wali</dt>
                  <dd className="text-right font-medium">{detailStudent.namaOrtu || '-'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5B7569]">Pekerjaan</dt>
                  <dd className="text-right font-medium">{detailStudent.pekerjaanOrtu || '-'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#5B7569]">Kontak Wali</dt>
                  <dd className="text-right font-mono font-medium">
                    {canMutate || roleProfile.role === 'Kepala Sekolah' || detailStudent.waliKelasUid === uid
                      ? detailStudent.kontakOrtu || '-'
                      : 'Terlindungi'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
