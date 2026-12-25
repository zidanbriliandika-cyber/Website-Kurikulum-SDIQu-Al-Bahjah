import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Edit3,
  Eye,
  Minus,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { AdminGuruRecord, RoleProfile, UserAccountRecord } from '../types/curriculum.ts';
import {
  DemoNoticeStrip,
  ErrorPanel,
  KpiMetricTile,
  LoadingPanel,
  ModalDialog,
  StatusText,
} from '../components/ui/DataState.tsx';

type TeacherDoc = AdminGuruRecord & { nipDemo?: string };

function DocCheck({ ok }: { ok: boolean }) {
  return ok ? (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#E9F3ED] text-[#0E4B35]"
      title="Tersedia"
    >
      <Check className="h-3.5 w-3.5" />
    </span>
  ) : (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#FBF6E8] text-[#9F7215]"
      title="Belum lengkap"
    >
      <Minus className="h-3.5 w-3.5" />
    </span>
  );
}

const DEFAULT_BERKAS: AdminGuruRecord['berkasWajib'] = {
  skMengajar: true,
  protaPromes: true,
  modulAjar: false,
  jurnalHarian: true,
  daftarNilai: false,
};

export function AdministrasiGuruPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [items, setItems] = useState<TeacherDoc[]>([]);
  const [targetTeachers, setTargetTeachers] = useState<UserAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Arsip'>('Aktif');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailTeacher, setDetailTeacher] = useState<TeacherDoc | null>(null);

  const [form, setForm] = useState({
    ownerUid: uid,
    nipDemo: '',
    nama: '',
    jenisKelamin: 'L' as 'L' | 'P',
    alamat: '',
    nomorTelepon: '',
    email: '',
    jabatan: 'Guru Kelas',
    tugasTambahan: '',
    mapelUtama: "Tahfidz Al-Qur'an",
    kelasAmpu: 'Kelas 4A',
    statusKepegawaian: 'Tetap Yayasan' as AdminGuruRecord['statusKepegawaian'],
    statusAktif: true,
    berkasWajib: { ...DEFAULT_BERKAS },
  });

  const canManageTeachers =
    roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [data, staff] = await Promise.all([
        firestoreService.listAdminGuru(roleProfile.role, uid),
        canManageTeachers
          ? firestoreService.listTargetTeachers(roleProfile.role, uid, roleProfile.displayName)
          : Promise.resolve([]),
      ]);
      setItems(data);
      setTargetTeachers(staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data guru.');
    } finally {
      setLoading(false);
    }
  }, [canManageTeachers, roleProfile.displayName, roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((g) => {
      const nipVal = (g.nipDemo || g.nip || '').toLowerCase();
      const matchesSearch =
        !q ||
        g.nama.toLowerCase().includes(q) ||
        nipVal.includes(q) ||
        g.mapelUtama.toLowerCase().includes(q) ||
        g.kelasAmpu.toLowerCase().includes(q);
      const isAct = g.statusAktif !== false;
      const matchesStatus =
        statusFilter === 'Semua' || (statusFilter === 'Aktif' ? isAct : !isAct);
      return matchesSearch && matchesStatus;
    });
  }, [items, search, statusFilter]);

  const openCreateModal = () => {
    const preferred = targetTeachers.find((s) => s.role === 'Guru') ?? targetTeachers[0];
    setEditingId(null);
    setForm({
      ownerUid: preferred?.uid ?? uid,
      nipDemo: `DEMO-G${Date.now().toString().slice(-4)}`,
      nama: preferred?.displayName ?? '',
      jenisKelamin: 'L',
      alamat: '',
      nomorTelepon: '',
      email: preferred?.email ?? '',
      jabatan: 'Guru Kelas',
      tugasTambahan: '',
      mapelUtama: "Tahfidz Al-Qur'an",
      kelasAmpu:
        preferred?.assignedClasses && preferred.assignedClasses.length > 0
          ? preferred.assignedClasses.join(', ')
          : 'Kelas 4A',
      statusKepegawaian: 'Tetap Yayasan',
      statusAktif: true,
      berkasWajib: { ...DEFAULT_BERKAS },
    });
    setModalOpen(true);
  };

  const openEditModal = (g: TeacherDoc) => {
    setEditingId(g.id);
    setForm({
      ownerUid: g.ownerUid || uid,
      nipDemo: g.nipDemo || g.nip || '',
      nama: g.nama,
      jenisKelamin: g.jenisKelamin === 'P' ? 'P' : 'L',
      alamat: g.alamat || '',
      nomorTelepon: g.nomorTelepon || '',
      email: g.email || '',
      jabatan: g.jabatan,
      tugasTambahan: g.tugasTambahan || '',
      mapelUtama: g.mapelUtama,
      kelasAmpu: g.kelasAmpu,
      statusKepegawaian: g.statusKepegawaian,
      statusAktif: g.statusAktif !== false,
      berkasWajib: g.berkasWajib ? { ...g.berkasWajib } : { ...DEFAULT_BERKAS },
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await firestoreService.updateAdminGuru(editingId, form);
        const flags = Object.values(form.berkasWajib);
        const kelengkapanBerkas = Math.round((flags.filter(Boolean).length / 5) * 100);
        setItems((prev) =>
          prev.map((item) =>
            item.id === editingId
              ? { ...item, ...form, nip: form.nipDemo, kelengkapanBerkas }
              : item
          )
        );
      } else {
        const created = await firestoreService.createAdminGuru(uid, form);
        setItems((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data guru.');
    }
  };

  const handleToggleArchive = async (g: TeacherDoc) => {
    const nextActive = g.statusAktif === false;
    try {
      await firestoreService.updateAdminGuru(g.id, { statusAktif: nextActive });
      setItems((prev) =>
        prev.map((item) => (item.id === g.id ? { ...item, statusAktif: nextActive } : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status aktif guru.');
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const activeItems = items.filter((g) => g.statusAktif !== false);
  const lengkap100 = activeItems.filter((g) => g.kelengkapanBerkas === 100).length;
  const rataKelengkapan = activeItems.length
    ? Math.round(activeItems.reduce((acc, cur) => acc + cur.kelengkapanBerkas, 0) / activeItems.length)
    : 0;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Database & Administrasi Guru" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile
          label="Pendidik Aktif"
          value={activeItems.length}
          subtext={`${items.length} total data pada koleksi teachers`}
        />
        <KpiMetricTile
          label="Berkas 100% Lengkap"
          value={`${lengkap100} Guru`}
          subtext="Memenuhi 5 komponen administrasi"
        />
        <KpiMetricTile
          label="Rata-Rata Kelengkapan"
          value={`${rataKelengkapan}%`}
          subtext="SK, Prota/Promes, Modul, Jurnal, Nilai"
          accent="gold"
        />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 lg:flex-row lg:items-center">
          <div>
            <h3 className="font-display text-base font-bold text-[#0E4B35]">
              Database Pendidik & Kelengkapan Berkas Guru
            </h3>
            <p className="mt-0.5 text-xs text-[#557063]">
              Profil kepegawaian pendidik, tugas tambahan, kelas ampu, dan checklist administrasi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama guru, NIP, mapel..."
                className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] pl-9 pr-3 text-xs text-[#11221B] placeholder:text-[#6B8478] focus:border-[#0E4B35] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'Semua' | 'Aktif' | 'Arsip')}
              className="h-10 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-medium text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Aktif">Status: Aktif</option>
              <option value="Arsip">Status: Arsip</option>
              <option value="Semua">Semua Status</option>
            </select>

            {canManageTeachers && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Tambah Guru
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                <th className="py-3 pr-3">ID / NIP</th>
                <th className="py-3 px-3">Nama Pendidik & Jabatan</th>
                <th className="py-3 px-3">Mapel & Kelas Ampu</th>
                <th className="py-3 px-2 text-center">SK</th>
                <th className="py-3 px-2 text-center">Prota</th>
                <th className="py-3 px-2 text-center">Modul</th>
                <th className="py-3 px-2 text-center">Jurnal</th>
                <th className="py-3 px-2 text-center">Nilai</th>
                <th className="py-3 px-3 text-right">Berkas</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF4EF]">
              {filtered.map((g) => {
                const isAct = g.statusAktif !== false;
                return (
                  <tr key={g.id} className="hover:bg-[#F8FBF9]">
                    <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#5B7569]">
                      {g.nipDemo || g.nip}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-[#11221B]">{g.nama}</p>
                      <p className="text-xs text-[#5B7569]">
                        {g.jabatan} · {g.statusKepegawaian}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#0E4B35]">{g.mapelUtama}</p>
                      <p className="text-xs text-[#5B7569]">{g.kelasAmpu}</p>
                    </td>
                    <td className="py-3 px-2 text-center"><DocCheck ok={g.berkasWajib?.skMengajar} /></td>
                    <td className="py-3 px-2 text-center"><DocCheck ok={g.berkasWajib?.protaPromes} /></td>
                    <td className="py-3 px-2 text-center"><DocCheck ok={g.berkasWajib?.modulAjar} /></td>
                    <td className="py-3 px-2 text-center"><DocCheck ok={g.berkasWajib?.jurnalHarian} /></td>
                    <td className="py-3 px-2 text-center"><DocCheck ok={g.berkasWajib?.daftarNilai} /></td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-bold tabular-nums text-[#0E4B35]">
                      {g.kelengkapanBerkas}%
                    </td>
                    <td className="py-3 px-3">
                      <StatusText status={isAct ? 'Aktif' : 'Arsip'} />
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailTeacher(g)}
                          className="inline-flex h-8 items-center gap-1 rounded border border-[#CFE0D6] px-2.5 text-xs font-semibold text-[#0E4B35] hover:bg-[#F3F8F5]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detail
                        </button>
                        {canManageTeachers && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(g)}
                              className="inline-flex h-8 items-center gap-1 rounded border border-[#E7D8B1] bg-[#FBF6E8] px-2.5 text-xs font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleArchive(g)}
                              title={isAct ? 'Arsipkan Guru' : 'Aktifkan Guru'}
                              className="inline-flex h-8 items-center rounded border border-[#DCE8E1] px-2 text-xs text-[#4C6459] hover:bg-[#F1F7F4]"
                            >
                              {isAct ? <Archive className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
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
      </div>

      {/* Modal Tambah / Edit Guru */}
      <ModalDialog
        open={modalOpen}
        title={editingId ? 'Perbarui Data Pendidik' : 'Tambah Data Pendidik'}
        subtitle="Kelola biodata pendidik, kelas ampu, tugas tambahan, dan kelengkapan berkas."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingId && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                Akun Pengguna Target (Owner UID)
              </label>
              <select
                value={form.ownerUid}
                onChange={(e) => {
                  const selected = targetTeachers.find((t) => t.uid === e.target.value);
                  setForm({
                    ...form,
                    ownerUid: e.target.value,
                    nama: selected?.displayName ?? form.nama,
                    email: selected?.email ?? form.email,
                    kelasAmpu:
                      selected?.assignedClasses && selected.assignedClasses.length > 0
                        ? selected.assignedClasses.join(', ')
                        : form.kelasAmpu,
                  });
                }}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              >
                {targetTeachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.displayName} ({t.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">NIP / ID Pendidik</label>
              <input
                type="text"
                value={form.nipDemo}
                onChange={(e) => setForm({ ...form, nipDemo: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Lengkap & Gelar</label>
            <input
              type="text"
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              placeholder="Contoh: Ust. Ridwan Hakim"
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Jabatan</label>
              <input
                type="text"
                value={form.jabatan}
                onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tugas Tambahan</label>
              <input
                type="text"
                value={form.tugasTambahan}
                onChange={(e) => setForm({ ...form, tugasTambahan: e.target.value })}
                placeholder="Koordinator Tahfidz / Piket"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Kepegawaian</label>
              <select
                value={form.statusKepegawaian}
                onChange={(e) =>
                  setForm({ ...form, statusKepegawaian: e.target.value as AdminGuruRecord['statusKepegawaian'] })
                }
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="Tetap Yayasan">Tetap Yayasan</option>
                <option value="Tahfidz">Tahfidz</option>
                <option value="Kontrak">Kontrak</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Mapel Utama</label>
              <input
                type="text"
                value={form.mapelUtama}
                onChange={(e) => setForm({ ...form, mapelUtama: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kelas Ampu</label>
              <input
                type="text"
                value={form.kelasAmpu}
                onChange={(e) => setForm({ ...form, kelasAmpu: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">No. Telepon</label>
              <input
                type="text"
                value={form.nomorTelepon}
                onChange={(e) => setForm({ ...form, nomorTelepon: e.target.value })}
                placeholder="08xx-xxxx-xxxx"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Email Kontak</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="nama@sdiqu.sch.id"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Alamat</label>
              <input
                type="text"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                placeholder="Cirebon"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[#DCE8E1] bg-[#F8FBF9] p-3">
            <p className="mb-2 text-xs font-semibold text-[#0E4B35]">Checklist Kelengkapan Berkas Wajib</p>
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              {[
                ['skMengajar', 'SK Mengajar'],
                ['protaPromes', 'Prota / Promes'],
                ['modulAjar', 'Modul Ajar'],
                ['jurnalHarian', 'Jurnal Harian'],
                ['daftarNilai', 'Daftar Nilai'],
              ].map(([key, label]) => {
                const k = key as keyof AdminGuruRecord['berkasWajib'];
                return (
                  <label key={key} className="flex items-center gap-2 text-[#11221B]">
                    <input
                      type="checkbox"
                      checked={form.berkasWajib[k]}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          berkasWajib: { ...form.berkasWajib, [k]: e.target.checked },
                        })
                      }
                      className="h-4 w-4 rounded border-[#CFE0D6]"
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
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
              {editingId ? 'Simpan Perubahan' : 'Simpan Guru'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Detail Guru */}
      <ModalDialog
        open={Boolean(detailTeacher)}
        title={detailTeacher?.nama || 'Detail Pendidik'}
        subtitle={`NIP: ${detailTeacher?.nipDemo || detailTeacher?.nip || '-'} · ${detailTeacher?.jabatan || '-'}`}
        onClose={() => setDetailTeacher(null)}
      >
        {detailTeacher && (
          <div className="space-y-3 text-xs text-[#2B4338]">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E5EFE9] bg-[#F8FBF9] p-3.5">
              <div>
                <p className="text-[11px] text-[#5B7569]">Status Kepegawaian</p>
                <p className="mt-0.5 font-semibold text-[#0E4B35]">{detailTeacher.statusKepegawaian}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#5B7569]">Mapel & Kelas Ampu</p>
                <p className="mt-0.5 font-semibold text-[#0E4B35]">
                  {detailTeacher.mapelUtama} · {detailTeacher.kelasAmpu}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#5B7569]">Tugas Tambahan</p>
                <p className="mt-0.5 font-medium">{detailTeacher.tugasTambahan || '-'}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#5B7569]">Kontak & Email</p>
                <p className="mt-0.5 font-mono text-[11px]">
                  {detailTeacher.nomorTelepon || '-'} · {detailTeacher.email || '-'}
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EFE9] p-3.5">
              <p className="text-[11px] text-[#5B7569]">Alamat Domisili</p>
              <p className="mt-0.5 font-medium">{detailTeacher.alamat || '-'}</p>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
