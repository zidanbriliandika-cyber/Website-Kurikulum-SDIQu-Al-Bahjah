import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Edit3, Plus, Search } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { DatabaseModulItem, RoleProfile } from '../types/curriculum.ts';
import {
  DemoNoticeStrip,
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  ModalDialog,
} from '../components/ui/DataState.tsx';

type ModulKategori = NonNullable<DatabaseModulItem['kategori']>;

export function DatabaseModulPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [moduls, setModuls] = useState<DatabaseModulItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formatFilter, setFormatFilter] = useState('Semua');
  const [kategoriFilter, setKategoriFilter] = useState('Semua');
  const [groupBy, setGroupBy] = useState<'none' | 'mapel' | 'jenjang' | 'kategori'>('none');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    judul: '',
    kategori: 'Modul Ajar' as ModulKategori,
    jenjangKelas: 'Kelas 4',
    mapel: 'Matematika',
    format: 'PDF' as DatabaseModulItem['format'],
    tahun: '2026/2027',
    ukuran: '1.5 MB',
    penyusun: roleProfile.displayName,
  });

  const isAdminOrWaka =
    roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreService.listModuls(roleProfile.role, uid);
      setModuls(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat database modul Firestore.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return moduls.filter((m) => {
      const matchFormat = formatFilter === 'Semua' || m.format === formatFilter;
      const matchKat = kategoriFilter === 'Semua' || (m.kategori || 'Modul Ajar') === kategoriFilter;
      const q = search.trim().toLowerCase();
      const matchQuery =
        !q ||
        m.judul.toLowerCase().includes(q) ||
        m.mapel.toLowerCase().includes(q) ||
        m.kodeModul.toLowerCase().includes(q) ||
        m.jenjangKelas.toLowerCase().includes(q);
      return matchFormat && matchKat && matchQuery;
    });
  }, [moduls, formatFilter, kategoriFilter, search]);

  const groupedEntries = useMemo(() => {
    if (groupBy === 'none') {
      return [['Semua Modul', filtered]] as [string, DatabaseModulItem[]][];
    }
    const groups = new Map<string, DatabaseModulItem[]>();
    filtered.forEach((m) => {
      const key =
        groupBy === 'mapel'
          ? m.mapel
          : groupBy === 'jenjang'
            ? m.jenjangKelas
            : m.kategori || 'Modul Ajar';
      const arr = groups.get(key) ?? [];
      arr.push(m);
      groups.set(key, arr);
    });
    return Array.from(groups.entries());
  }, [filtered, groupBy]);

  const handleDownload = async (modul: DatabaseModulItem) => {
    try {
      await firestoreService.incrementModulDownload(modul.id);
      setModuls((prev) =>
        prev.map((m) => (m.id === modul.id ? { ...m, diunduh: m.diunduh + 1 } : m))
      );
      const content = `MODUL PEMBELAJARAN SDIQU AL-BAHJAH\nKode: ${modul.kodeModul}\nJudul: ${modul.judul}\nKategori: ${modul.kategori || 'Modul Ajar'}\nJenjang: ${modul.jenjangKelas}\nMata Pelajaran: ${modul.mapel}\nPenyusun: ${modul.penyusun}\nTahun Pelajaran: ${modul.tahun}\n`;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${modul.kodeModul}-SDIQU.txt`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat unduhan modul.');
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      judul: '',
      kategori: 'Modul Ajar',
      jenjangKelas: 'Kelas 4',
      mapel: 'Matematika',
      format: 'PDF',
      tahun: '2026/2027',
      ukuran: '1.5 MB',
      penyusun: roleProfile.displayName,
    });
    setModalOpen(true);
  };

  const openEditModal = (m: DatabaseModulItem) => {
    setEditingId(m.id);
    setForm({
      judul: m.judul,
      kategori: m.kategori || 'Modul Ajar',
      jenjangKelas: m.jenjangKelas,
      mapel: m.mapel,
      format: m.format,
      tahun: m.tahun || '2026/2027',
      ukuran: m.ukuran || '1.5 MB',
      penyusun: m.penyusun,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await firestoreService.updateModul(editingId, form);
        setModuls((prev) =>
          prev.map((m) => (m.id === editingId ? { ...m, ...form } : m))
        );
      } else {
        const created = await firestoreService.createModul(uid, form);
        setModuls((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan modul ke Firestore.');
    }
  };

  if (loading) return <LoadingPanel rows={5} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Database Modul & Bahan Ajar" />

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
              {['Semua', 'PDF', 'DOCX', 'PPTX'].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    formatFilter === fmt ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter Kategori Modul"
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Semua">Kategori: Semua</option>
              <option value="Modul Ajar">Modul Ajar</option>
              <option value="LKPD">LKPD</option>
              <option value="Panduan Tahfidz">Panduan Tahfidz</option>
              <option value="Bahan Ajar">Bahan Ajar</option>
            </select>

            <select
              aria-label="Pengelompokan Modul"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as 'none' | 'mapel' | 'jenjang' | 'kategori')}
              className="h-9 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="none">Tampilan: Semua</option>
              <option value="mapel">Kelompok: Per Mapel</option>
              <option value="jenjang">Kelompok: Per Jenjang</option>
              <option value="kategori">Kelompok: Per Kategori</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, kode, atau mapel..."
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
                Tambah Modul
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyPanel
              title="Modul Tidak Ditemukan"
              description="Sesuaikan filter kategori/format atau tambahkan modul baru ke koleksi learning_modules."
              actionLabel={roleProfile.canCreate && moduls.length === 0 ? 'Tambah Modul Baru' : 'Reset Filter'}
              onAction={() => {
                if (roleProfile.canCreate && moduls.length === 0) openCreateModal();
                else {
                  setFormatFilter('Semua');
                  setKategoriFilter('Semua');
                  setSearch('');
                }
              }}
            />
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {groupedEntries.map(([groupTitle, groupItems]) => (
              <div key={groupTitle}>
                {groupBy !== 'none' && (
                  <h4 className="mb-3 border-b border-[#EDF4EF] pb-1.5 font-display text-sm font-bold text-[#0E4B35]">
                    {groupTitle} ({groupItems.length})
                  </h4>
                )}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {groupItems.map((modul) => {
                    const canEdit = isAdminOrWaka || modul.ownerUid === uid;
                    return (
                      <article
                        key={modul.id}
                        className="flex flex-col justify-between rounded-xl border border-[#DCE8E1] bg-[#FAFDFB] p-5"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs text-[#5B7569]">
                            <span className="font-mono font-semibold text-[#0E4B35]">{modul.kodeModul}</span>
                            <span className="font-mono tabular-nums">
                              {modul.format} · {modul.ukuran}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] font-semibold text-[#9F7215]">
                            {modul.kategori || 'Modul Ajar'} · TP {modul.tahun}
                          </p>
                          <h3 className="mt-1 font-display text-sm font-bold leading-snug text-[#11221B]">
                            {modul.judul}
                          </h3>
                          <p className="mt-1.5 text-xs text-[#4C6459]">
                            {modul.jenjangKelas} · {modul.mapel}
                          </p>
                          <p className="mt-1 text-xs text-[#60796D]">Penyusun: {modul.penyusun}</p>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[#E6F0EA] pt-3">
                          <span className="font-mono text-xs tabular-nums text-[#5B7569]">
                            {modul.diunduh} unduhan
                          </span>
                          <div className="flex items-center gap-1.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditModal(modul)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E5D3A7] bg-[#FBF6E8] px-2.5 py-1.5 text-xs font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleDownload(modul)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFE0D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4B35] transition-colors hover:bg-[#E9F3ED] whitespace-nowrap"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Unduh
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ModalDialog
        open={modalOpen}
        title={editingId ? 'Perbarui Informasi Modul' : 'Tambah Modul ke Database'}
        subtitle="Entri disimpan di koleksi learning_modules."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Judul Modul</label>
            <input
              type="text"
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kategori</label>
              <select
                value={form.kategori}
                onChange={(e) => setForm({ ...form, kategori: e.target.value as ModulKategori })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="Modul Ajar">Modul Ajar</option>
                <option value="LKPD">LKPD</option>
                <option value="Panduan Tahfidz">Panduan Tahfidz</option>
                <option value="Bahan Ajar">Bahan Ajar</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tahun Pelajaran</label>
              <input
                type="text"
                value={form.tahun}
                onChange={(e) => setForm({ ...form, tahun: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Jenjang</label>
              <input
                type="text"
                value={form.jenjangKelas}
                onChange={(e) => setForm({ ...form, jenjangKelas: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Mapel</label>
              <input
                type="text"
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Format</label>
              <select
                value={form.format}
                onChange={(e) => setForm({ ...form, format: e.target.value as DatabaseModulItem['format'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="PDF">PDF</option>
                <option value="DOCX">DOCX</option>
                <option value="PPTX">PPTX</option>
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
              {editingId ? 'Simpan Pembaruan' : 'Simpan Modul'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
