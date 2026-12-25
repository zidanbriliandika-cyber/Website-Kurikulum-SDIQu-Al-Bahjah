import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Eye, Plus, Search } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { JurnalEntry, RoleProfile } from '../types/curriculum.ts';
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

type JurnalSubView = 'daftar' | 'metode-media' | 'project';

const METODE_OPTIONS = [
  'Diskusi & Latihan Terbimbing',
  "Talaqqi & Tasmi' Berpasangan",
  'Project-Based Learning & Presentasi',
  'Menulis Terpadu & Umpan Balik',
  'Bercerita & Praktik Simulasi',
  'Talaqqi Klasikal & Privat',
];

const MEDIA_OPTIONS = [
  'Alat Peraga Kartu Pecahan & Papan Tulis',
  "Mushaf Al-Qur'an & Audio Murottal",
  'LKPD Cetak & Kartu Gambar Seri',
  'Proyektor Slide & Model Bola Planet',
  'Buku Saku Adab & Poster Kelas',
  'Buku Qiroati & Kartu Huruf Hijaiyah',
];

export function JurnalPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [items, setItems] = useState<JurnalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subView, setSubView] = useState<JurnalSubView>('daftar');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<JurnalEntry | null>(null);
  const [verifyItem, setVerifyItem] = useState<JurnalEntry | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<JurnalEntry['status']>('Terverifikasi');
  const [verifyCatatan, setVerifyCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectableClasses = useMemo(
    () => getSelectableClassesForUser(roleProfile),
    [roleProfile]
  );

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    kelas: selectableClasses[0] ?? '',
    mapel: 'Matematika',
    guru: roleProfile.displayName,
    jamKe: '1–2',
    materiPokok: '',
    kegiatanPembelajaran: '',
    metode: METODE_OPTIONS[0],
    mediaPembelajaran: MEDIA_OPTIONS[0],
    project: '',
    kendala: '',
    tindakLanjut: '',
    hadir: '27',
    izin: '0',
    sakit: '0',
    alpha: '0',
    catatan: '',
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
      const data = await firestoreService.listJurnal(roleProfile.role, uid);
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data jurnal Firestore.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchStatus = statusFilter === 'Semua' || item.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchQuery =
        !q ||
        item.materiPokok.toLowerCase().includes(q) ||
        item.guru.toLowerCase().includes(q) ||
        item.mapel.toLowerCase().includes(q) ||
        item.kelas.toLowerCase().includes(q) ||
        item.metode.toLowerCase().includes(q) ||
        item.mediaPembelajaran.toLowerCase().includes(q) ||
        item.project.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [items, search, statusFilter]);

  const projectItems = useMemo(
    () =>
      filtered.filter(
        (item) => item.project && !item.project.toLowerCase().includes('non-proyek')
      ),
    [filtered]
  );

  const openCreateModal = () => {
    setEditingId(null);
    setForm((prev) => ({
      ...prev,
      tanggal: new Date().toISOString().slice(0, 10),
      kelas: selectableClasses[0] ?? prev.kelas,
      materiPokok: '',
      kegiatanPembelajaran: '',
      project: '',
      kendala: '',
      tindakLanjut: '',
      catatan: '',
    }));
    setModalOpen(true);
  };

  const openEditModal = (item: JurnalEntry) => {
    setEditingId(item.id);
    setForm({
      tanggal: item.tanggal,
      kelas: item.kelas,
      mapel: item.mapel,
      guru: item.guru,
      jamKe: item.jamKe,
      materiPokok: item.materiPokok,
      kegiatanPembelajaran: item.kegiatanPembelajaran || '',
      metode: item.metode || METODE_OPTIONS[0],
      mediaPembelajaran: item.mediaPembelajaran || MEDIA_OPTIONS[0],
      project: item.project || '',
      kendala: item.kendala || '',
      tindakLanjut: item.tindakLanjut || '',
      hadir: String(item.hadir),
      izin: String(item.izin),
      sakit: String(item.sakit),
      alpha: String(item.alpha),
      catatan: item.catatan || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const numericPayload = {
        ...form,
        hadir: Number(form.hadir) || 0,
        izin: Number(form.izin) || 0,
        sakit: Number(form.sakit) || 0,
        alpha: Number(form.alpha) || 0,
      };
      if (editingId) {
        await firestoreService.updateJurnal(editingId, numericPayload);
        setItems((prev) =>
          prev.map((it) => (it.id === editingId ? { ...it, ...numericPayload } : it))
        );
      } else {
        const created = await firestoreService.createJurnal(uid, numericPayload);
        setItems((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jurnal.');
    } finally {
      setSubmitting(false);
    }
  };

  const openVerifyModal = (item: JurnalEntry, initialStatus: JurnalEntry['status']) => {
    setVerifyItem(item);
    setVerifyStatus(initialStatus);
    setVerifyCatatan(item.catatan || '');
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyItem) return;
    try {
      setSubmitting(true);
      await firestoreService.updateJurnalStatus(verifyItem.id, uid, verifyStatus, verifyCatatan);
      setItems((prev) =>
        prev.map((it) =>
          it.id === verifyItem.id
            ? { ...it, status: verifyStatus, catatan: verifyCatatan, verifiedByUid: uid }
            : it
        )
      );
      setVerifyItem(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi jurnal.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const terverifikasi = items.filter((i) => i.status === 'Terverifikasi').length;
  const totalProject = items.filter(
    (i) => i.project && !i.project.toLowerCase().includes('non-proyek')
  ).length;
  const uniqueMetode = new Set(items.map((i) => i.metode)).size;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Jurnal Harian Pembelajaran" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile label="Total Jurnal Tercatat" value={items.length} subtext={`${terverifikasi} sudah terverifikasi`} />
        <KpiMetricTile label="Variasi Metode & Media" value={`${uniqueMetode} Metode`} subtext="Aktif dipakai dalam KBM" accent="green" />
        <KpiMetricTile label="Aktivitas Project Santri" value={`${totalProject} Project`} subtext="Pembelajaran berbasis proyek" accent="gold" />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#E9F3ED] p-1">
              <button
                type="button"
                onClick={() => setSubView('daftar')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  subView === 'daftar' ? 'bg-[#0E4B35] text-white' : 'text-[#0E4B35] hover:bg-white/60'
                }`}
              >
                Daftar Jurnal KBM
              </button>
              <button
                type="button"
                onClick={() => setSubView('metode-media')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  subView === 'metode-media' ? 'bg-[#0E4B35] text-white' : 'text-[#0E4B35] hover:bg-white/60'
                }`}
              >
                Metode & Media
              </button>
              <button
                type="button"
                onClick={() => setSubView('project')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  subView === 'project' ? 'bg-[#0E4B35] text-white' : 'text-[#0E4B35] hover:bg-white/60'
                }`}
              >
                Project Pembelajaran
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
              {['Semua', 'Terverifikasi', 'Menunggu Verifikasi', 'Perlu Revisi'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab
                      ? 'bg-[#C99A2E] text-[#082B1E]'
                      : 'text-[#486256] hover:text-[#0E4B35]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari materi, metode, media, project..."
                className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] pl-9 pr-3 text-xs text-[#11221B] placeholder:text-[#6B8478] focus:border-[#0E4B35] focus:bg-white focus:outline-none"
              />
            </div>

            {roleProfile.canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Catat Jurnal
              </button>
            )}
          </div>
        </div>

        {subView === 'daftar' &&
          (filtered.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel
                title="Belum Ada Jurnal di Firestore"
                description="Tambahkan jurnal harian pembelajaran baru atau reset filter pencarian."
                actionLabel={roleProfile.canCreate ? 'Catat Jurnal Baru' : 'Reset Filter'}
                onAction={() => {
                  if (roleProfile.canCreate && items.length === 0) openCreateModal();
                  else {
                    setSearch('');
                    setStatusFilter('Semua');
                  }
                }}
              />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">Tanggal & Jam</th>
                    <th className="py-3 px-3">Kelas & Mapel</th>
                    <th className="py-3 px-3">Materi & Kegiatan</th>
                    <th className="py-3 px-3">Metode & Media</th>
                    <th className="py-3 px-3">Guru</th>
                    <th className="py-3 px-3 text-right">H/I/S/A</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {filtered.map((item) => {
                    const canEdit =
                      roleProfile.role === 'Administrator' ||
                      roleProfile.role === 'Waka Kurikulum' ||
                      (item.ownerUid === uid && item.status !== 'Terverifikasi');
                    return (
                      <tr key={item.id} className="align-top hover:bg-[#F8FBF9]">
                        <td className="py-3.5 pr-3">
                          <p className="font-mono text-xs font-semibold tabular-nums text-[#0E4B35]">
                            {item.tanggal}
                          </p>
                          <p className="mt-0.5 text-xs text-[#5B7569]">Jam ke {item.jamKe}</p>
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="font-semibold text-[#11221B]">{item.kelas}</p>
                          <p className="mt-0.5 text-xs text-[#5B7569]">{item.mapel}</p>
                        </td>
                        <td className="max-w-[230px] py-3.5 px-3">
                          <p className="font-medium text-[#11221B]">{item.materiPokok}</p>
                          {item.kegiatanPembelajaran && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-[#5B7569]">
                              {item.kegiatanPembelajaran}
                            </p>
                          )}
                        </td>
                        <td className="max-w-[200px] py-3.5 px-3">
                          <p className="text-xs font-semibold text-[#0E4B35]">{item.metode}</p>
                          <p className="mt-0.5 text-xs text-[#5B7569]">{item.mediaPembelajaran}</p>
                        </td>
                        <td className="py-3.5 px-3 text-xs font-medium text-[#294236]">{item.guru}</td>
                        <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-[#294236]">
                          {item.hadir}/{item.izin}/{item.sakit}/{item.alpha}
                        </td>
                        <td className="py-3.5 px-3">
                          <StatusText status={item.status} />
                          {item.catatan && (
                            <p className="mt-1 max-w-[160px] text-[11px] text-[#8A6315]">
                              {item.catatan}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailItem(item)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-[#CFE0D6] px-2 text-[11px] font-semibold text-[#0E4B35] hover:bg-[#F3F8F5]"
                            >
                              <Eye className="h-3 w-3" />
                              Detail
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                              >
                                <Edit3 className="h-3 w-3" />
                                Edit
                              </button>
                            )}
                            {roleProfile.canVerify && (
                              <button
                                type="button"
                                onClick={() => openVerifyModal(item, 'Terverifikasi')}
                                className="inline-flex h-7 items-center gap-1 rounded bg-[#0E4B35] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0A3626]"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Tinjau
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
          ))}

        {subView === 'metode-media' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">Kelas & Mapel</th>
                  <th className="py-3 px-3">Guru Pengampu</th>
                  <th className="py-3 px-3">Metode Pembelajaran</th>
                  <th className="py-3 px-3">Media Pembelajaran</th>
                  <th className="py-3 pl-3">Materi Pokok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FBF9]">
                    <td className="py-3.5 pr-3">
                      <p className="font-semibold text-[#0E4B35]">{item.kelas}</p>
                      <p className="text-xs text-[#5B7569]">{item.mapel} · {item.tanggal}</p>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-medium text-[#294236]">{item.guru}</td>
                    <td className="py-3.5 px-3 text-xs font-semibold text-[#11221B]">{item.metode}</td>
                    <td className="py-3.5 px-3 text-xs text-[#4C6459]">{item.mediaPembelajaran}</td>
                    <td className="py-3.5 pl-3 text-xs text-[#294236]">{item.materiPokok}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subView === 'project' &&
          (projectItems.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel
                title="Belum Ada Project Pembelajaran"
                description="Tambahkan jurnal baru dengan mengisi nama proyek pada kolom Project Pembelajaran."
                actionLabel={roleProfile.canCreate ? 'Catat Project Baru' : 'Lihat Semua Jurnal'}
                onAction={() => {
                  if (roleProfile.canCreate) openCreateModal();
                  else setSubView('daftar');
                }}
              />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">Nama Project Pembelajaran</th>
                    <th className="py-3 px-3">Kelas & Mapel</th>
                    <th className="py-3 px-3">Metode & Media Pendukung</th>
                    <th className="py-3 px-3">Guru Pembimbing</th>
                    <th className="py-3 pl-3">Status Jurnal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {projectItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3.5 pr-3">
                        <p className="font-semibold text-[#9F7215]">{item.project}</p>
                        <p className="text-xs text-[#5B7569]">{item.materiPokok}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-semibold text-[#0E4B35]">{item.kelas}</p>
                        <p className="text-xs text-[#5B7569]">{item.mapel}</p>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#4C6459]">
                        <p className="font-medium text-[#11221B]">{item.metode}</p>
                        <p>{item.mediaPembelajaran}</p>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#294236]">{item.guru}</td>
                      <td className="py-3.5 pl-3"><StatusText status={item.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>

      {/* Modal Input / Edit Jurnal */}
      <ModalDialog
        open={modalOpen}
        title={editingId ? 'Perbarui Jurnal Pembelajaran' : 'Input Jurnal Harian Pembelajaran'}
        subtitle="Tersimpan ke Cloud Firestore sesuai kewenangan akun."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tanggal</label>
              <input
                type="date"
                value={form.tanggal}
                onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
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
                {selectableClasses.length === 0 ? (
                  <option value="">Belum ada kelas ampu ditetapkan</option>
                ) : (
                  selectableClasses.map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))
                )}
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
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Jam Pelajaran</label>
              <input
                type="text"
                value={form.jamKe}
                onChange={(e) => setForm({ ...form, jamKe: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Materi Pokok</label>
            <input
              type="text"
              value={form.materiPokok}
              onChange={(e) => setForm({ ...form, materiPokok: e.target.value })}
              placeholder="Tuliskan pokok bahasan pembelajaran..."
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
              Kegiatan Pembelajaran
            </label>
            <textarea
              rows={2}
              value={form.kegiatanPembelajaran}
              onChange={(e) => setForm({ ...form, kegiatanPembelajaran: e.target.value })}
              placeholder="Ringkasan pembukaan, inti pembelajaran, latihan, dan penutup..."
              className="w-full rounded-lg border border-[#CFE0D6] px-3 py-2 text-sm focus:border-[#0E4B35] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Metode Pembelajaran</label>
              <select
                value={form.metode}
                onChange={(e) => setForm({ ...form, metode: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
              >
                {METODE_OPTIONS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Media Pembelajaran</label>
              <select
                value={form.mediaPembelajaran}
                onChange={(e) => setForm({ ...form, mediaPembelajaran: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
              >
                {MEDIA_OPTIONS.map((med) => (
                  <option key={med} value={med}>{med}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
              Project Pembelajaran (Opsional)
            </label>
            <input
              type="text"
              value={form.project}
              onChange={(e) => setForm({ ...form, project: e.target.value })}
              placeholder="Contoh: Diorama Tata Surya / Poster Adab"
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kendala Kelas</label>
              <input
                type="text"
                value={form.kendala}
                onChange={(e) => setForm({ ...form, kendala: e.target.value })}
                placeholder="Kendala pemahaman atau sarana..."
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tindak Lanjut</label>
              <input
                type="text"
                value={form.tindakLanjut}
                onChange={(e) => setForm({ ...form, tindakLanjut: e.target.value })}
                placeholder="Langkah perbaikan pertemuan berikutnya..."
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { key: 'hadir', label: 'Hadir' },
              { key: 'izin', label: 'Izin' },
              { key: 'sakit', label: 'Sakit' },
              { key: 'alpha', label: 'Alpha' },
            ].map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">{field.label}</label>
                <input
                  type="number"
                  min={0}
                  value={form[field.key as keyof typeof form]}
                  onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] px-2.5 text-sm font-mono tabular-nums focus:border-[#0E4B35] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A] hover:bg-[#F3F8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || selectableClasses.length === 0}
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Jurnal'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Detail Jurnal */}
      <ModalDialog
        open={Boolean(detailItem)}
        title={`Detail Jurnal — ${detailItem?.kelas || ''}`}
        subtitle={`${detailItem?.tanggal || ''} · Jam ke ${detailItem?.jamKe || ''} · ${detailItem?.mapel || ''}`}
        onClose={() => setDetailItem(null)}
      >
        {detailItem && (
          <div className="space-y-3 text-xs text-[#2B4338]">
            <div className="rounded-lg border border-[#E5EFE9] bg-[#F8FBF9] p-3.5">
              <p className="text-[11px] font-semibold text-[#5B7569]">Materi Pokok</p>
              <p className="mt-0.5 text-sm font-bold text-[#0E4B35]">{detailItem.materiPokok}</p>
              <p className="mt-2 text-[11px] font-semibold text-[#5B7569]">Kegiatan Pembelajaran</p>
              <p className="mt-0.5 leading-relaxed">{detailItem.kegiatanPembelajaran || '-'}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E5EFE9] p-3.5">
              <div>
                <p className="text-[11px] text-[#5B7569]">Kendala</p>
                <p className="mt-0.5 font-medium">{detailItem.kendala || 'Tidak ada kendala'}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#5B7569]">Tindak Lanjut</p>
                <p className="mt-0.5 font-medium">{detailItem.tindakLanjut || '-'}</p>
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EFE9] p-3.5">
              <p className="text-[11px] text-[#5B7569]">Status & Catatan Verifikator</p>
              <div className="mt-1 flex items-center justify-between">
                <StatusText status={detailItem.status} />
                <span className="font-mono text-[#0E4B35]">
                  H:{detailItem.hadir} I:{detailItem.izin} S:{detailItem.sakit} A:{detailItem.alpha}
                </span>
              </div>
              {detailItem.catatan && (
                <p className="mt-2 rounded bg-[#FBF6E8] p-2 text-[#8A6315]">{detailItem.catatan}</p>
              )}
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Modal Verifikasi / Revisi Pimpinan */}
      <ModalDialog
        open={Boolean(verifyItem)}
        title="Verifikasi Jurnal Pembelajaran"
        subtitle={`${verifyItem?.guru || ''} · ${verifyItem?.kelas || ''} (${verifyItem?.tanggal || ''})`}
        onClose={() => setVerifyItem(null)}
      >
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Keputusan Verifikasi</label>
            <select
              value={verifyStatus}
              onChange={(e) => setVerifyStatus(e.target.value as JurnalEntry['status'])}
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Terverifikasi">Terverifikasi (Disetujui)</option>
              <option value="Perlu Revisi">Perlu Revisi</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
              Catatan Kepala Sekolah / Waka Kurikulum
            </label>
            <textarea
              rows={3}
              value={verifyCatatan}
              onChange={(e) => setVerifyCatatan(e.target.value)}
              placeholder="Tuliskan apresiasi atau arahan revisi jurnal..."
              className="w-full rounded-lg border border-[#CFE0D6] px-3 py-2 text-sm focus:border-[#0E4B35] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setVerifyItem(null)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Keputusan'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
