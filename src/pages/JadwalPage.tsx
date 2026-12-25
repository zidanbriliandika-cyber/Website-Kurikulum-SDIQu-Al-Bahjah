import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { JadwalEntry, RoleProfile, UserAccountRecord } from '../types/curriculum.ts';
import { SCHOOL_CLASSES } from '../utils/classOptions.ts';
import {
  DemoNoticeStrip,
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  ModalDialog,
} from '../components/ui/DataState.tsx';

const DAYS = ['Semua', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'] as const;

export function JadwalPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [items, setItems] = useState<JadwalEntry[]>([]);
  const [targetTeachers, setTargetTeachers] = useState<UserAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [hari, setHari] = useState<string>('Semua');
  const [kelasFilter, setKelasFilter] = useState<string>('Semua');
  const [guruFilter, setGuruFilter] = useState<string>('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    hari: 'Senin' as JadwalEntry['hari'],
    jamKe: '1–2',
    waktu: '07.30 – 08.40',
    kelas: 'Kelas 4A',
    mapel: 'Matematika',
    teacherUid: uid,
    guru: roleProfile.displayName,
    guruPengganti: '',
    catatanJadwal: '',
    ruang: 'R. 4A',
  });

  const canManageSchedule =
    roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [data, staff] = await Promise.all([
        firestoreService.listJadwal(roleProfile.role, uid),
        canManageSchedule
          ? firestoreService.listTargetTeachers(roleProfile.role, uid, roleProfile.displayName)
          : Promise.resolve([]),
      ]);
      setItems(data);
      setTargetTeachers(staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal pelajaran Firestore.');
    } finally {
      setLoading(false);
    }
  }, [canManageSchedule, roleProfile.displayName, roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const kelasOptions = useMemo(
    () => ['Semua', ...Array.from(new Set(items.map((i) => i.kelas)))],
    [items]
  );

  const guruOptions = useMemo(
    () => ['Semua', ...Array.from(new Set(items.map((i) => i.guru)))],
    [items]
  );

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchHari = hari === 'Semua' || item.hari === hari;
      const matchKelas = kelasFilter === 'Semua' || item.kelas === kelasFilter;
      const matchGuru = guruFilter === 'Semua' || item.guru === guruFilter;
      return matchHari && matchKelas && matchGuru;
    });
  }, [items, hari, kelasFilter, guruFilter]);

  const openCreateModal = () => {
    const preferred = targetTeachers.find((s) => s.role === 'Guru') ?? targetTeachers[0];
    setEditingId(null);
    setForm({
      hari: 'Senin',
      jamKe: '1–2',
      waktu: '07.30 – 08.40',
      kelas: SCHOOL_CLASSES[3] || 'Kelas 4A',
      mapel: 'Matematika',
      teacherUid: preferred?.uid ?? uid,
      guru: preferred?.displayName ?? roleProfile.displayName,
      guruPengganti: '',
      catatanJadwal: '',
      ruang: 'R. 4A',
    });
    setModalOpen(true);
  };

  const openEditModal = (item: JadwalEntry) => {
    setEditingId(item.id);
    setForm({
      hari: item.hari,
      jamKe: item.jamKe,
      waktu: item.waktu,
      kelas: item.kelas,
      mapel: item.mapel,
      teacherUid: item.teacherUid || uid,
      guru: item.guru,
      guruPengganti: item.guruPengganti || '',
      catatanJadwal: item.catatanJadwal || '',
      ruang: item.ruang,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await firestoreService.updateJadwal(editingId, form);
        setItems((prev) =>
          prev.map((it) => (it.id === editingId ? { ...it, ...form } : it))
        );
      } else {
        const created = await firestoreService.createJadwal(uid, form);
        setItems((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Jadwal Pelajaran" />

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setHari(day)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  hari === day ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter Per Kelas"
              value={kelasFilter}
              onChange={(e) => setKelasFilter(e.target.value)}
              className="h-10 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              {kelasOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'Semua' ? 'Per Kelas: Semua' : opt}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Per Guru"
              value={guruFilter}
              onChange={(e) => setGuruFilter(e.target.value)}
              className="h-10 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              {guruOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'Semua' ? 'Per Guru: Semua' : opt}
                </option>
              ))}
            </select>

            {canManageSchedule && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Tambah Jadwal
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyPanel
              title="Jadwal Kosong"
              description="Belum ada jadwal pelajaran di Firestore untuk kombinasi filter yang dipilih."
              actionLabel="Tampilkan Semua Hari"
              onAction={() => {
                setHari('Semua');
                setKelasFilter('Semua');
                setGuruFilter('Semua');
              }}
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">Hari</th>
                  <th className="py-3 px-3">Jam & Waktu</th>
                  <th className="py-3 px-3">Kelas</th>
                  <th className="py-3 px-3">Mata Pelajaran</th>
                  <th className="py-3 px-3">Guru Pengampu & Pengganti</th>
                  <th className="py-3 px-3">Ruang</th>
                  {canManageSchedule && <th className="py-3 pl-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FBF9]">
                    <td className="py-3 pr-3 font-semibold text-[#0E4B35]">{item.hari}</td>
                    <td className="py-3 px-3">
                      <p className="font-mono text-xs font-semibold tabular-nums text-[#11221B]">{item.waktu}</p>
                      <p className="text-xs text-[#5B7569]">Jam ke {item.jamKe}</p>
                    </td>
                    <td className="py-3 px-3 font-medium text-[#9F7215]">{item.kelas}</td>
                    <td className="py-3 px-3 font-semibold text-[#11221B]">{item.mapel}</td>
                    <td className="py-3 px-3 text-xs text-[#294236]">
                      <p className="font-medium">{item.guru}</p>
                      {item.guruPengganti && (
                        <p className="text-[11px] font-semibold text-[#9F7215]">
                          Pengganti: {item.guruPengganti}
                        </p>
                      )}
                      {item.catatanJadwal && (
                        <p className="text-[11px] text-[#5B7569]">{item.catatanJadwal}</p>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-[#4C6459]">{item.ruang}</td>
                    {canManageSchedule && (
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2.5 text-[11px] font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog
        open={modalOpen}
        title={editingId ? 'Perbarui Jadwal Pelajaran' : 'Tambah Jadwal Pelajaran'}
        subtitle="Kelola jadwal kelas, guru pengampu, dan guru pengganti sementara."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
              Guru Pengampu (Target Akun)
            </label>
            <select
              value={form.teacherUid}
              onChange={(e) => {
                const selected = targetTeachers.find((t) => t.uid === e.target.value);
                setForm({
                  ...form,
                  teacherUid: e.target.value,
                  guru: selected?.displayName ?? form.guru,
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Hari</label>
              <select
                value={form.hari}
                onChange={(e) => setForm({ ...form, hari: e.target.value as JadwalEntry['hari'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kelas</label>
              <select
                value={form.kelas}
                onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                {SCHOOL_CLASSES.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Jam Ke</label>
              <input
                type="text"
                value={form.jamKe}
                onChange={(e) => setForm({ ...form, jamKe: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Waktu</label>
              <input
                type="text"
                value={form.waktu}
                onChange={(e) => setForm({ ...form, waktu: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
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
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Ruang</label>
              <input
                type="text"
                value={form.ruang}
                onChange={(e) => setForm({ ...form, ruang: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                Guru Pengganti (Opsional)
              </label>
              <input
                type="text"
                value={form.guruPengganti}
                onChange={(e) => setForm({ ...form, guruPengganti: e.target.value })}
                placeholder="Kosongkan jika guru tetap hadir"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Catatan Jadwal</label>
              <input
                type="text"
                value={form.catatanJadwal}
                onChange={(e) => setForm({ ...form, catatanJadwal: e.target.value })}
                placeholder="Catatan singkat"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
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
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626]"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
