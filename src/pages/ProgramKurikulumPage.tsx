import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { ProgramKurikulumItem, RoleProfile } from '../types/curriculum.ts';
import {
  DemoNoticeStrip,
  EmptyPanel,
  ErrorPanel,
  KpiMetricTile,
  LoadingPanel,
  ModalDialog,
  StatusText,
} from '../components/ui/DataState.tsx';

type ProgramFreq = NonNullable<ProgramKurikulumItem['frekuensi']>;

export function ProgramKurikulumPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [programs, setPrograms] = useState<ProgramKurikulumItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kategoriFilter, setKategoriFilter] = useState('Semua');
  const [frekFilter, setFrekFilter] = useState('Semua');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    namaProgram: '',
    kategori: 'Program Qurani' as ProgramKurikulumItem['kategori'],
    frekuensi: 'Bulanan' as ProgramFreq,
    periode: 'Jan – Mar 2027',
    penanggungJawab: roleProfile.displayName,
    targetCapaian: '',
    progres: '0',
    status: 'Perencanaan' as ProgramKurikulumItem['status'],
  });

  const canManageProgram =
    roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreService.listPrograms(roleProfile.role, uid);
      setPrograms(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat program kurikulum Firestore.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return programs.filter((p) => {
      const mKat = kategoriFilter === 'Semua' || p.kategori === kategoriFilter;
      const mFreq = frekFilter === 'Semua' || (p.frekuensi || 'Bulanan') === frekFilter;
      return mKat && mFreq;
    });
  }, [programs, kategoriFilter, frekFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      namaProgram: '',
      kategori: 'Program Qurani',
      frekuensi: 'Bulanan',
      periode: 'Jan – Mar 2027',
      penanggungJawab: roleProfile.displayName,
      targetCapaian: '',
      progres: '0',
      status: 'Perencanaan',
    });
    setModalOpen(true);
  };

  const openEditModal = (p: ProgramKurikulumItem) => {
    setEditingId(p.id);
    setForm({
      namaProgram: p.namaProgram,
      kategori: p.kategori,
      frekuensi: p.frekuensi || 'Bulanan',
      periode: p.periode,
      penanggungJawab: p.penanggungJawab,
      targetCapaian: p.targetCapaian,
      progres: String(p.progres),
      status: p.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: Partial<ProgramKurikulumItem> = {
        namaProgram: form.namaProgram,
        kategori: form.kategori,
        frekuensi: form.frekuensi,
        periode: form.periode,
        penanggungJawab: form.penanggungJawab,
        targetCapaian: form.targetCapaian,
        progres: Number(form.progres) || 0,
        status: form.status,
      };
      if (editingId) {
        await firestoreService.updateProgram(editingId, payload);
        setPrograms((prev) =>
          prev.map((item) => (item.id === editingId ? { ...item, ...payload } : item))
        );
      } else {
        const created = await firestoreService.createProgram(uid, payload);
        setPrograms((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan program ke Firestore.');
    }
  };

  if (loading) return <LoadingPanel rows={5} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Program Kurikulum" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile label="Total Program Terdaftar" value={programs.length} subtext="Rencana kerja tahun pelajaran 2026/2027" />
        <KpiMetricTile label="Sedang Berjalan" value={programs.filter((p) => p.status === 'Berjalan').length} subtext="Aktif dilaksanakan semester ini" />
        <KpiMetricTile label="Telah Selesai" value={programs.filter((p) => p.status === 'Selesai').length} subtext="Evaluasi ketercapaian tuntas" accent="gold" />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
              {['Semua', 'Program Qurani', 'Intrakurikuler', 'Kokurikuler', 'Peningkatan Mutu'].map((kat) => (
                <button
                  key={kat}
                  type="button"
                  onClick={() => setKategoriFilter(kat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    kategoriFilter === kat ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
                  }`}
                >
                  {kat}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter Frekuensi Program"
              value={frekFilter}
              onChange={(e) => setFrekFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Semua">Periode: Semua</option>
              <option value="Harian">Harian</option>
              <option value="Mingguan">Mingguan</option>
              <option value="Bulanan">Bulanan</option>
              <option value="Tahunan">Tahunan</option>
            </select>
          </div>

          {canManageProgram && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Tambah Program
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyPanel
              title="Belum Ada Program Kurikulum"
              description="Tambahkan program unggulan atau sesuaikan filter kategori dan frekuensi."
              actionLabel={canManageProgram && programs.length === 0 ? 'Tambah Program Baru' : 'Tampilkan Semua'}
              onAction={() => {
                if (canManageProgram && programs.length === 0) openCreateModal();
                else {
                  setKategoriFilter('Semua');
                  setFrekFilter('Semua');
                }
              }}
            />
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((item) => (
              <div key={item.id} className="rounded-xl border border-[#DCE8E1] bg-[#FAFDFB] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#9F7215]">
                      {item.kategori} · {item.frekuensi || 'Bulanan'} · {item.periode}
                    </p>
                    <h3 className="mt-1 font-display text-base font-bold text-[#0E4B35]">
                      {item.namaProgram}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={item.status} />
                    {canManageProgram && (
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#4C6459]">
                  Target: {item.targetCapaian}
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5B7569]">Penanggung jawab: {item.penanggungJawab}</span>
                    <span className="font-mono font-bold tabular-nums text-[#0E4B35]">{item.progres}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E3EEE8]">
                    <div
                      className="h-full rounded-full bg-[#0E4B35]"
                      style={{ width: `${item.progres}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ModalDialog
        open={modalOpen}
        title={editingId ? 'Perbarui Program & Progres' : 'Tambah Program Kurikulum'}
        subtitle="Program kerja dan progres ketercapaian pada koleksi curriculum_programs."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Program</label>
            <input
              type="text"
              value={form.namaProgram}
              onChange={(e) => setForm({ ...form, namaProgram: e.target.value })}
              placeholder="Contoh: Pekan Evaluasi Tahfidz Kelas 1–3"
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kategori</label>
              <select
                value={form.kategori}
                onChange={(e) => setForm({ ...form, kategori: e.target.value as ProgramKurikulumItem['kategori'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                {['Program Qurani', 'Intrakurikuler', 'Kokurikuler', 'Peningkatan Mutu'].map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Frekuensi</label>
              <select
                value={form.frekuensi}
                onChange={(e) => setForm({ ...form, frekuensi: e.target.value as ProgramFreq })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="Harian">Harian</option>
                <option value="Mingguan">Mingguan</option>
                <option value="Bulanan">Bulanan</option>
                <option value="Tahunan">Tahunan</option>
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
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Penanggung Jawab</label>
              <input
                type="text"
                value={form.penanggungJawab}
                onChange={(e) => setForm({ ...form, penanggungJawab: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Progres (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.progres}
                onChange={(e) => setForm({ ...form, progres: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Pelaksanaan</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProgramKurikulumItem['status'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="Perencanaan">Perencanaan</option>
                <option value="Berjalan">Berjalan</option>
                <option value="Selesai">Selesai</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Target Capaian</label>
            <input
              type="text"
              value={form.targetCapaian}
              onChange={(e) => setForm({ ...form, targetCapaian: e.target.value })}
              placeholder="Indikator keberhasilan program..."
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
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
              {editingId ? 'Simpan Pembaruan' : 'Simpan Program'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
