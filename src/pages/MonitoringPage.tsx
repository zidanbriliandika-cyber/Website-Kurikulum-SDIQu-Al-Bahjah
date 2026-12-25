import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { MonitoringItem, RoleProfile, UserAccountRecord } from '../types/curriculum.ts';
import { SCHOOL_CLASSES, normalizeClassLabel } from '../utils/classOptions.ts';
import {
  DemoNoticeStrip,
  ErrorPanel,
  KpiMetricTile,
  LoadingPanel,
  ModalDialog,
  StatusText,
} from '../components/ui/DataState.tsx';

type TindakLanjutStatus = NonNullable<MonitoringItem['tindakLanjutStatus']>;

export function MonitoringPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [items, setItems] = useState<MonitoringItem[]>([]);
  const [targetTeachers, setTargetTeachers] = useState<UserAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [tlFilter, setTlFilter] = useState('Semua');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MonitoringItem | null>(null);

  const [form, setForm] = useState({
    teacherUid: uid,
    guru: roleProfile.displayName,
    kelas: 'Kelas 4A',
    jurnalHarian: '90',
    absensi: '95',
    penilaian: '88',
    perangkatAjar: '92',
    tindakLanjutStatus: 'Dalam Pendampingan' as TindakLanjutStatus,
    catatanSupervisor: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [data, staff] = await Promise.all([
        firestoreService.listMonitoring(roleProfile.role, uid),
        roleProfile.canVerify
          ? firestoreService.listTargetTeachers(roleProfile.role, uid, roleProfile.displayName)
          : Promise.resolve([]),
      ]);
      setItems(data);
      setTargetTeachers(staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data monitoring Firestore.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.canVerify, roleProfile.displayName, roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const mStatus = statusFilter === 'Semua' || item.status === statusFilter;
      const mTl =
        tlFilter === 'Semua' || (item.tindakLanjutStatus || 'Dalam Pendampingan') === tlFilter;
      return mStatus && mTl;
    });
  }, [items, statusFilter, tlFilter]);

  const openCreateModal = () => {
    const preferred = targetTeachers.find((s) => s.role === 'Guru') ?? targetTeachers[0];
    const firstClass =
      preferred?.assignedClasses && preferred.assignedClasses.length > 0
        ? normalizeClassLabel(preferred.assignedClasses[0])
        : 'Kelas 4A';
    setEditingItem(null);
    setForm({
      teacherUid: preferred?.uid ?? uid,
      guru: preferred?.displayName ?? roleProfile.displayName,
      kelas: firstClass,
      jurnalHarian: '90',
      absensi: '95',
      penilaian: '88',
      perangkatAjar: '92',
      tindakLanjutStatus: 'Dalam Pendampingan',
      catatanSupervisor: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (item: MonitoringItem) => {
    setEditingItem(item);
    setForm({
      teacherUid: item.teacherUid || uid,
      guru: item.guru,
      kelas: item.kelas,
      jurnalHarian: String(item.jurnalHarian),
      absensi: String(item.absensi),
      penilaian: String(item.penilaian),
      perangkatAjar: String(item.perangkatAjar),
      tindakLanjutStatus: item.tindakLanjutStatus || 'Dalam Pendampingan',
      catatanSupervisor: item.catatanSupervisor || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const scores = {
        jurnalHarian: Number(form.jurnalHarian) || 0,
        absensi: Number(form.absensi) || 0,
        penilaian: Number(form.penilaian) || 0,
        perangkatAjar: Number(form.perangkatAjar) || 0,
        tindakLanjutStatus: form.tindakLanjutStatus,
        catatanSupervisor: form.catatanSupervisor,
      };
      if (editingItem) {
        const nextStatus = await firestoreService.updateMonitoring(editingItem.id, scores);
        const rataRata = Math.round(
          (scores.jurnalHarian + scores.absensi + scores.penilaian + scores.perangkatAjar) / 4
        );
        setItems((prev) =>
          prev.map((it) =>
            it.id === editingItem.id
              ? {
                  ...it,
                  ...scores,
                  rataRata,
                  status: nextStatus,
                  terakhirDiperbarui: new Date().toISOString().slice(0, 10),
                }
              : it
          )
        );
      } else {
        const created = await firestoreService.createMonitoring(uid, {
          teacherUid: form.teacherUid,
          guru: form.guru,
          kelas: form.kelas,
          ...scores,
        });
        setItems((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan hasil supervisi.');
    }
  };

  if (loading) return <LoadingPanel rows={5} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const lengkap = items.filter((i) => i.status === 'Lengkap').length;
  const avgScore = items.length
    ? Math.round(items.reduce((acc, cur) => acc + cur.rataRata, 0) / items.length)
    : 0;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Monitoring Administrasi" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile label="Indeks Ketercapaian Rata-Rata" value={`${avgScore}%`} subtext="Gabungan 4 komponen administrasi" />
        <KpiMetricTile label="Status Lengkap" value={`${lengkap} / ${items.length}`} subtext="Pendidik memenuhi target supervisi" />
        <KpiMetricTile label="Perlu Tindak Lanjut" value={items.filter((i) => i.status === 'Perlu Tindak Lanjut').length} subtext="Dijadwalkan pendampingan kurikulum" accent="gold" />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF4EF] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
              {['Semua', 'Lengkap', 'Dalam Proses', 'Perlu Tindak Lanjut'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter Tindak Lanjut"
              value={tlFilter}
              onChange={(e) => setTlFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Semua">Tindak Lanjut: Semua</option>
              <option value="Belum Ditindaklanjuti">Belum Ditindaklanjuti</option>
              <option value="Dalam Pendampingan">Dalam Pendampingan</option>
              <option value="Tuntas">Tuntas</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            {roleProfile.canVerify && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Catat Supervisi
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                <th className="py-3 pr-3">Guru & Kelas</th>
                <th className="py-3 px-2 text-right">Jurnal</th>
                <th className="py-3 px-2 text-right">Absensi</th>
                <th className="py-3 px-2 text-right">Nilai</th>
                <th className="py-3 px-2 text-right">Perangkat</th>
                <th className="py-3 px-2 text-right">Rata-Rata</th>
                <th className="py-3 px-3">Status & Tindak Lanjut</th>
                <th className="py-3 px-3">Catatan Supervisor</th>
                {roleProfile.canVerify && <th className="py-3 pl-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF4EF]">
              {filtered.map((item) => (
                <tr key={item.id} className="align-top hover:bg-[#F8FBF9]">
                  <td className="py-3.5 pr-3">
                    <p className="font-semibold text-[#11221B]">{item.guru}</p>
                    <p className="text-xs text-[#5B7569]">
                      {item.kelas} · <span className="font-mono tabular-nums">{item.terakhirDiperbarui}</span>
                    </p>
                  </td>
                  <td className="py-3.5 px-2 text-right font-mono text-xs tabular-nums text-[#294236]">{item.jurnalHarian}%</td>
                  <td className="py-3.5 px-2 text-right font-mono text-xs tabular-nums text-[#294236]">{item.absensi}%</td>
                  <td className="py-3.5 px-2 text-right font-mono text-xs tabular-nums text-[#294236]">{item.penilaian}%</td>
                  <td className="py-3.5 px-2 text-right font-mono text-xs tabular-nums text-[#294236]">{item.perangkatAjar}%</td>
                  <td className="py-3.5 px-2 text-right font-mono text-xs font-bold tabular-nums text-[#0E4B35]">{item.rataRata}%</td>
                  <td className="py-3.5 px-3">
                    <StatusText status={item.status} />
                    <p className="mt-1 text-[11px] font-medium text-[#5B7569]">
                      TL: {item.tindakLanjutStatus || 'Dalam Pendampingan'}
                    </p>
                  </td>
                  <td className="max-w-xs py-3.5 px-3 text-xs text-[#4C6459]">{item.catatanSupervisor}</td>
                  {roleProfile.canVerify && (
                    <td className="py-3.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2.5 text-[11px] font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                      >
                        <Edit3 className="h-3 w-3" />
                        Perbarui
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ModalDialog
        open={modalOpen}
        title={editingItem ? `Perbarui Supervisi — ${editingItem.guru}` : 'Catat Hasil Supervisi Administrasi'}
        subtitle="Penilaian 4 komponen administrasi pembelajaran & status tindak lanjut."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingItem && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                  Guru Target Supervisi
                </label>
                <select
                  value={form.teacherUid}
                  onChange={(e) => {
                    const selected = targetTeachers.find((t) => t.uid === e.target.value);
                    const nextClass =
                      selected?.assignedClasses && selected.assignedClasses.length > 0
                        ? normalizeClassLabel(selected.assignedClasses[0])
                        : form.kelas;
                    setForm({
                      ...form,
                      teacherUid: e.target.value,
                      guru: selected?.displayName ?? form.guru,
                      kelas: nextClass,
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
            </div>
          )}

          <div className="grid grid-cols-4 gap-2">
            {[
              { key: 'jurnalHarian', label: 'Jurnal %' },
              { key: 'absensi', label: 'Absensi %' },
              { key: 'penilaian', label: 'Nilai %' },
              { key: 'perangkatAjar', label: 'Perangkat %' },
            ].map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">{field.label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form[field.key as keyof typeof form]}
                  onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] px-2.5 text-sm font-mono tabular-nums focus:border-[#0E4B35] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Tindak Lanjut</label>
            <select
              value={form.tindakLanjutStatus}
              onChange={(e) =>
                setForm({ ...form, tindakLanjutStatus: e.target.value as TindakLanjutStatus })
              }
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
            >
              <option value="Belum Ditindaklanjuti">Belum Ditindaklanjuti</option>
              <option value="Dalam Pendampingan">Dalam Pendampingan</option>
              <option value="Tuntas">Tuntas</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Catatan Supervisor</label>
            <textarea
              rows={2}
              value={form.catatanSupervisor}
              onChange={(e) => setForm({ ...form, catatanSupervisor: e.target.value })}
              placeholder="Ringkasan hasil pembinaan dan rekomendasi..."
              className="w-full rounded-lg border border-[#CFE0D6] px-3 py-2 text-sm focus:border-[#0E4B35] focus:outline-none"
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
              {editingItem ? 'Simpan Pembaruan' : 'Simpan Supervisi'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
