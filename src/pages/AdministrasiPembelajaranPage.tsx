import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Plus, Search } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { AdminPembelajaranDoc, RoleProfile } from '../types/curriculum.ts';
import { getSelectableClassesForUser } from '../utils/classOptions.ts';
import {
  DemoNoticeStrip,
  EmptyPanel,
  ErrorPanel,
  KpiMetricTile,
  LoadingPanel,
  ModalDialog,
  StatusText,
} from '../components/ui/DataState.tsx';

export function AdministrasiPembelajaranPage({
  uid,
  roleProfile,
}: {
  uid: string;
  roleProfile: RoleProfile;
}) {
  const [docs, setDocs] = useState<AdminPembelajaranDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jenisFilter, setJenisFilter] = useState('Semua');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [reviewDoc, setReviewDoc] = useState<AdminPembelajaranDoc | null>(null);
  const [reviewStatus, setReviewStatus] = useState<AdminPembelajaranDoc['status']>('Disetujui');
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectableClasses = useMemo(
    () => getSelectableClassesForUser(roleProfile),
    [roleProfile]
  );

  const [form, setForm] = useState({
    judul: '',
    jenis: 'Modul Ajar' as AdminPembelajaranDoc['jenis'],
    kelas: selectableClasses[0] ?? '',
    mapel: 'Matematika',
    tahunAjaran: '2026/2027',
    ukuran: '1.4 MB',
    guru: roleProfile.displayName,
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      guru: roleProfile.displayName,
      kelas: selectableClasses.includes(prev.kelas)
        ? prev.kelas
        : (selectableClasses[0] ?? ''),
    }));
  }, [roleProfile.displayName, selectableClasses]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreService.listAdminPembelajaran(roleProfile.role, uid);
      setDocs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat administrasi pembelajaran.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return docs.filter((doc) => {
      const matchJenis = jenisFilter === 'Semua' || doc.jenis === jenisFilter;
      const q = search.trim().toLowerCase();
      const matchQuery =
        !q ||
        doc.judul.toLowerCase().includes(q) ||
        doc.guru.toLowerCase().includes(q) ||
        doc.kode.toLowerCase().includes(q);
      return matchJenis && matchQuery;
    });
  }, [docs, jenisFilter, search]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm((prev) => ({ ...prev, judul: '', ukuran: '1.4 MB' }));
    setModalOpen(true);
  };

  const openEditModal = (d: AdminPembelajaranDoc) => {
    setEditingId(d.id);
    setForm({
      judul: d.judul,
      jenis: d.jenis,
      kelas: d.kelas,
      mapel: d.mapel,
      tahunAjaran: d.tahunAjaran || '2026/2027',
      ukuran: d.ukuran || '1.4 MB',
      guru: d.guru,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      if (editingId) {
        await firestoreService.updateAdminPembelajaran(editingId, form);
        setDocs((prev) =>
          prev.map((d) =>
            d.id === editingId
              ? { ...d, ...form, diunggah: new Date().toISOString().slice(0, 10) }
              : d
          )
        );
      } else {
        const created = await firestoreService.createAdminPembelajaran(uid, form);
        setDocs((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan dokumen.');
    } finally {
      setSubmitting(false);
    }
  };

  const openReviewModal = (d: AdminPembelajaranDoc) => {
    setReviewDoc(d);
    setReviewStatus(d.status === 'Menunggu Verifikasi' ? 'Disetujui' : d.status);
    setReviewNote(d.catatanVerifikator || '');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewDoc) return;
    try {
      setSubmitting(true);
      await firestoreService.updateAdminPembelajaranStatus(reviewDoc.id, reviewStatus, reviewNote);
      setDocs((prev) =>
        prev.map((d) =>
          d.id === reviewDoc.id ? { ...d, status: reviewStatus, catatanVerifikator: reviewNote } : d
        )
      );
      setReviewDoc(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status verifikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const approved = docs.filter((d) => d.status === 'Disetujui').length;
  const pending = docs.filter((d) => d.status === 'Menunggu Verifikasi').length;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Administrasi Pembelajaran" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile label="Total Perangkat Terdata" value={docs.length} subtext="Prota, Promes, ATP, Modul Ajar, KKTP, Silabus Tahfidz" />
        <KpiMetricTile label="Perangkat Disetujui" value={approved} subtext="Siap digunakan dalam KBM" />
        <KpiMetricTile label="Menunggu Verifikasi" value={pending} subtext="Dalam antrean tinjauan kurikuler" accent="gold" />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
            {['Semua', 'ATP', 'Modul Ajar', 'Prota', 'Promes', 'KKTP', 'Silabus Tahfidz'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setJenisFilter(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  jenisFilter === tab ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari dokumen atau guru..."
                className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] pl-9 pr-3 text-xs text-[#11221B] placeholder:text-[#6B8478] focus:border-[#0E4B35] focus:bg-white focus:outline-none"
              />
            </div>

            {roleProfile.canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Tambah Perangkat
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyPanel
              title="Belum Ada Perangkat Pembelajaran"
              description="Tambahkan perangkat ajar baru ke koleksi learning_documents di Cloud Firestore."
              actionLabel={roleProfile.canCreate ? 'Tambah Perangkat' : 'Reset Filter'}
              onAction={() => {
                if (roleProfile.canCreate && docs.length === 0) openCreateModal();
                else {
                  setJenisFilter('Semua');
                  setSearch('');
                }
              }}
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">Kode</th>
                  <th className="py-3 px-3">Judul Perangkat & Jenis</th>
                  <th className="py-3 px-3">Kelas & Mapel</th>
                  <th className="py-3 px-3">Penyusun & TP</th>
                  <th className="py-3 px-3">Tanggal & Ukuran</th>
                  <th className="py-3 px-3">Status & Catatan</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {filtered.map((docItem) => {
                  const canEditDoc =
                    roleProfile.role === 'Administrator' ||
                    roleProfile.role === 'Waka Kurikulum' ||
                    (docItem.ownerUid === uid && docItem.status !== 'Disetujui');
                  return (
                    <tr key={docItem.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#5B7569]">{docItem.kode}</td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#11221B]">{docItem.judul}</p>
                        <p className="text-xs font-medium text-[#9F7215]">{docItem.jenis}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-[#0E4B35]">{docItem.kelas}</p>
                        <p className="text-xs text-[#5B7569]">{docItem.mapel}</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#294236]">
                        <p className="font-medium">{docItem.guru}</p>
                        <p className="font-mono text-[11px] text-[#5B7569]">TP {docItem.tahunAjaran || '2026/2027'}</p>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-[#5B7569]">
                        {docItem.diunggah} · {docItem.ukuran}
                      </td>
                      <td className="py-3 px-3">
                        <StatusText status={docItem.status} />
                        {docItem.catatanVerifikator && (
                          <p className="mt-1 max-w-[180px] text-[11px] text-[#8A6315]">
                            {docItem.catatanVerifikator}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canEditDoc && (
                            <button
                              type="button"
                              onClick={() => openEditModal(docItem)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit
                            </button>
                          )}
                          {roleProfile.canVerify && (
                            <button
                              type="button"
                              onClick={() => openReviewModal(docItem)}
                              className="inline-flex h-7 items-center gap-1 rounded bg-[#0E4B35] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0A3626]"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Verifikasi
                            </button>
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

      {/* Modal Tambah / Edit Perangkat */}
      <ModalDialog
        open={modalOpen}
        title={editingId ? 'Perbarui Perangkat Pembelajaran' : 'Unggah Perangkat Pembelajaran'}
        subtitle="Registrasi perangkat ajar ke koleksi learning_documents."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Judul Perangkat</label>
            <input
              type="text"
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              placeholder="Contoh: Modul Ajar Matematika Bab 3"
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Jenis Dokumen</label>
              <select
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value as AdminPembelajaranDoc['jenis'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                {['ATP', 'Modul Ajar', 'Prota', 'Promes', 'KKTP', 'Silabus Tahfidz'].map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kelas</label>
              <select
                value={form.kelas}
                onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                disabled={selectableClasses.length === 0}
                required
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none disabled:bg-[#F3F8F5]"
              >
                {selectableClasses.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Mata Pelajaran</label>
              <input
                type="text"
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tahun Pelajaran</label>
              <input
                type="text"
                value={form.tahunAjaran}
                onChange={(e) => setForm({ ...form, tahunAjaran: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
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
              disabled={submitting || selectableClasses.length === 0}
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Dokumen'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Verifikasi Perangkat */}
      <ModalDialog
        open={Boolean(reviewDoc)}
        title="Verifikasi Perangkat Pembelajaran"
        subtitle={`${reviewDoc?.judul || ''} · ${reviewDoc?.guru || ''}`}
        onClose={() => setReviewDoc(null)}
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Keputusan Verifikator</label>
            <select
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value as AdminPembelajaranDoc['status'])}
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Disetujui">Disetujui</option>
              <option value="Perlu Revisi">Perlu Revisi</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
              Catatan Revisi / Verifikasi
            </label>
            <textarea
              rows={3}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Tuliskan catatan pemeriksaan perangkat ajar..."
              className="w-full rounded-lg border border-[#CFE0D6] px-3 py-2 text-sm focus:border-[#0E4B35] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setReviewDoc(null)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626]"
            >
              Simpan Status
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
