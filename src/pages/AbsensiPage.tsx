import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, History, Lock, Plus, Search, Unlock } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type {
  AbsensiRecord,
  AttendanceSessionItem,
  RoleProfile,
  StudentMasterItem,
} from '../types/curriculum.ts';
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

type AbsensiDoc = AbsensiRecord & { nisDemo?: string };

export function AbsensiPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [records, setRecords] = useState<AbsensiDoc[]>([]);
  const [sessions, setSessions] = useState<AttendanceSessionItem[]>([]);
  const [students, setStudents] = useState<StudentMasterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [subView, setSubView] = useState<'harian' | 'rekap' | 'sesi'>('harian');
  const [rekapPeriode, setRekapPeriode] = useState<'Harian' | 'Mingguan' | 'Bulanan'>('Bulanan');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [historyRecord, setHistoryRecord] = useState<AbsensiDoc | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectableClasses = useMemo(
    () => getSelectableClassesForUser(roleProfile),
    [roleProfile]
  );

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    nisDemo: '',
    namaSantri: '',
    kelas: selectableClasses[0] ?? '',
    mapel: 'Harian / Wali Kelas',
    jenisKelamin: 'L' as 'L' | 'P',
    status: 'Hadir' as AbsensiRecord['status'],
    keterangan: 'Tepat waktu',
    waliKelas: roleProfile.displayName,
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      waliKelas: roleProfile.displayName,
      kelas: selectableClasses.includes(prev.kelas)
        ? prev.kelas
        : (selectableClasses[0] ?? ''),
    }));
  }, [roleProfile.displayName, selectableClasses]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [recList, sesList, stuList] = await Promise.all([
        firestoreService.listAbsensi(roleProfile.role, uid),
        firestoreService.listAttendanceSessions(roleProfile.role, uid),
        firestoreService.listStudents(roleProfile.role, uid),
      ]);
      setRecords(recList);
      setSessions(sesList);
      setStudents(stuList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data absensi Firestore.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sessionMap = useMemo(() => {
    const map = new Map<string, AttendanceSessionItem>();
    sessions.forEach((s) => map.set(s.id, s));
    return map;
  }, [sessions]);

  const isAdminOrWaka =
    roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const filtered = useMemo(() => {
    return records.filter((item) => {
      const matchStatus = statusFilter === 'Semua' || item.status === statusFilter;
      const q = search.trim().toLowerCase();
      const nisVal = (item.nisDemo || item.nis || '').toLowerCase();
      const matchQuery =
        !q ||
        item.namaSantri.toLowerCase().includes(q) ||
        nisVal.includes(q) ||
        item.kelas.toLowerCase().includes(q) ||
        (item.mapel || '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [records, statusFilter, search]);

  const rekapRows = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const currentMonth = today.slice(0, 7);
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

    const scoped = records.filter((r) => {
      if (rekapPeriode === 'Harian') return r.tanggal === today;
      if (rekapPeriode === 'Mingguan') return r.tanggal >= weekAgo;
      return r.tanggal.slice(0, 7) === currentMonth || records.length <= 20;
    });

    const grouped = new Map<
      string,
      { namaSantri: string; nis: string; kelas: string; hadir: number; izin: number; sakit: number; alpha: number }
    >();
    scoped.forEach((r) => {
      const key = `${r.nisDemo || r.nis || r.namaSantri}-${r.kelas}`;
      const existing = grouped.get(key) ?? {
        namaSantri: r.namaSantri,
        nis: r.nisDemo || r.nis || '-',
        kelas: r.kelas,
        hadir: 0,
        izin: 0,
        sakit: 0,
        alpha: 0,
      };
      if (r.status === 'Hadir') existing.hadir += 1;
      else if (r.status === 'Izin') existing.izin += 1;
      else if (r.status === 'Sakit') existing.sakit += 1;
      else if (r.status === 'Alpha') existing.alpha += 1;
      grouped.set(key, existing);
    });
    return Array.from(grouped.values());
  }, [records, rekapPeriode]);

  const handleStatusUpdate = async (item: AbsensiDoc, status: AbsensiRecord['status']) => {
    const session = item.sessionId ? sessionMap.get(item.sessionId) : undefined;
    if (session?.status === 'Terkunci') {
      setError('Sesi absensi sudah dikunci. Buka sesi terlebih dahulu melalui tab Sesi & Penguncian.');
      return;
    }
    try {
      const nextHistory = await firestoreService.updateAbsensi(item.id, status, item.keterangan, {
        uid,
        name: roleProfile.displayName,
      });
      setRecords((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, status, changeHistory: nextHistory } : r))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status kehadiran.');
    }
  };

  const handleToggleLock = async (session: AttendanceSessionItem) => {
    const nextStatus: 'Terbuka' | 'Terkunci' =
      session.status === 'Terkunci' ? 'Terbuka' : 'Terkunci';
    try {
      await firestoreService.toggleAttendanceSessionLock(session.id, nextStatus);
      setSessions((prev) =>
        prev.map((s) => (s.id === session.id ? { ...s, status: nextStatus } : s))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status penguncian sesi.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const created = await firestoreService.createAbsensi(uid, form);
      setRecords((prev) => [created, ...prev]);
      const refreshedSessions = await firestoreService.listAttendanceSessions(roleProfile.role, uid);
      setSessions(refreshedSessions);
      setModalOpen(false);
      setForm((prev) => ({ ...prev, nisDemo: '', namaSantri: '', keterangan: 'Tepat waktu' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat absensi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const countHadir = records.filter((r) => r.status === 'Hadir').length;
  const countIzinSakit = records.filter((r) => r.status === 'Izin' || r.status === 'Sakit').length;
  const countAlpha = records.filter((r) => r.status === 'Alpha').length;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Absensi Santri" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile label="Santri Hadir" value={countHadir} subtext="Tercatat hadir di Firestore" />
        <KpiMetricTile label="Izin & Sakit" value={countIzinSakit} subtext="Dengan keterangan wali santri" accent="gold" />
        <KpiMetricTile label="Tanpa Keterangan (Alpha)" value={countAlpha} subtext="Perlu konfirmasi wali kelas" accent="gold" />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#E9F3ED] p-1">
              {[
                { id: 'harian', label: 'Daftar Harian' },
                { id: 'rekap', label: 'Rekap Periode' },
                { id: 'sesi', label: `Sesi & Penguncian (${sessions.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubView(t.id as 'harian' | 'rekap' | 'sesi')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    subView === t.id ? 'bg-[#0E4B35] text-white' : 'text-[#0E4B35] hover:bg-white/60'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {subView === 'harian' && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
                {['Semua', 'Hadir', 'Izin', 'Sakit', 'Alpha'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === tab ? 'bg-[#C99A2E] text-[#082B1E]' : 'text-[#486256] hover:text-[#0E4B35]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {subView === 'harian' && (
              <div className="relative flex-1 sm:w-56 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari santri, NIS, mapel..."
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] pl-9 pr-3 text-xs text-[#11221B] placeholder:text-[#6B8478] focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {roleProfile.canCreate && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Catat Absensi
              </button>
            )}
          </div>
        </div>

        {subView === 'harian' &&
          (filtered.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel
                title="Belum Ada Catatan Absensi"
                description="Tambahkan entri absensi santri baru ke Cloud Firestore."
                actionLabel={roleProfile.canCreate ? 'Catat Absensi Baru' : 'Tampilkan Semua'}
                onAction={() => {
                  if (roleProfile.canCreate && records.length === 0) setModalOpen(true);
                  else {
                    setStatusFilter('Semua');
                    setSearch('');
                  }
                }}
              />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">NIS</th>
                    <th className="py-3 px-3">Nama Santri</th>
                    <th className="py-3 px-3">Kelas & Mapel</th>
                    <th className="py-3 px-3">Keterangan</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Ubah Kehadiran & Riwayat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {filtered.map((item) => {
                    const session = item.sessionId ? sessionMap.get(item.sessionId) : undefined;
                    const locked = session?.status === 'Terkunci';
                    return (
                      <tr key={item.id} className="hover:bg-[#F8FBF9]">
                        <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#4C6459]">
                          {item.nisDemo || item.nis}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-[#11221B]">{item.namaSantri}</p>
                          <p className="text-xs text-[#5B7569]">
                            {item.jenisKelamin === 'L' ? 'Putra' : 'Putri'} · {item.tanggal}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-medium text-[#0E4B35]">{item.kelas}</p>
                          <p className="text-xs text-[#5B7569]">{item.mapel || 'Harian'}</p>
                        </td>
                        <td className="py-3 px-3 text-xs text-[#4C6459]">{item.keterangan}</td>
                        <td className="py-3 px-3">
                          <StatusText status={item.status} />
                          {locked && (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#8A6315]">
                              <Lock className="h-3 w-3" /> Sesi Terkunci
                            </p>
                          )}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {roleProfile.canCreate &&
                              (['Hadir', 'Izin', 'Sakit', 'Alpha'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={locked}
                                  onClick={() => void handleStatusUpdate(item, st)}
                                  className={`rounded border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-40 ${
                                    item.status === st
                                      ? 'border-[#0E4B35] bg-[#0E4B35] text-white'
                                      : 'border-[#DCE8E1] text-[#4C6459] hover:border-[#0E4B35] hover:text-[#0E4B35]'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            <button
                              type="button"
                              onClick={() => setHistoryRecord(item)}
                              title="Riwayat Perubahan"
                              className="ml-1 inline-flex h-7 items-center gap-1 rounded border border-[#CFE0D6] px-2 text-[11px] font-semibold text-[#0E4B35] hover:bg-[#F3F8F5]"
                            >
                              <History className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {subView === 'rekap' && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#4C6459]">
                <CalendarDays className="h-4 w-4 text-[#0E4B35]" />
                <span>Rekapitulasi Kehadiran Santri Berdasarkan Periode</span>
              </div>
              <div className="inline-flex rounded-lg bg-[#F1F7F4] p-1">
                {(['Harian', 'Mingguan', 'Bulanan'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setRekapPeriode(p)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold ${
                      rekapPeriode === p ? 'bg-[#0E4B35] text-white' : 'text-[#486256]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">NIS</th>
                    <th className="py-3 px-3">Nama Santri</th>
                    <th className="py-3 px-3">Kelas</th>
                    <th className="py-3 px-3 text-right">Hadir</th>
                    <th className="py-3 px-3 text-right">Izin</th>
                    <th className="py-3 px-3 text-right">Sakit</th>
                    <th className="py-3 px-3 text-right">Alpha</th>
                    <th className="py-3 pl-3 text-right">% Hadir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {rekapRows.map((row, idx) => {
                    const total = row.hadir + row.izin + row.sakit + row.alpha;
                    const pct = total > 0 ? Math.round((row.hadir / total) * 100) : 0;
                    return (
                      <tr key={idx} className="hover:bg-[#F8FBF9]">
                        <td className="py-3 pr-3 font-mono text-xs text-[#5B7569]">{row.nis}</td>
                        <td className="py-3 px-3 font-semibold text-[#11221B]">{row.namaSantri}</td>
                        <td className="py-3 px-3 text-xs font-medium text-[#0E4B35]">{row.kelas}</td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-[#136B44]">{row.hadir}</td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-[#8C6514]">{row.izin}</td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-[#8C6514]">{row.sakit}</td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-[#B45309]">{row.alpha}</td>
                        <td className="py-3 pl-3 text-right font-mono text-xs font-bold text-[#0E4B35]">{pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {subView === 'sesi' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">Tanggal</th>
                  <th className="py-3 px-3">Kelas & Mapel</th>
                  <th className="py-3 px-3">Wali / Pengampu</th>
                  <th className="py-3 px-3 text-right">H / I / S / A</th>
                  <th className="py-3 px-3">Status Sesi</th>
                  <th className="py-3 pl-3 text-right">Penguncian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {sessions.map((s) => {
                  const locked = s.status === 'Terkunci';
                  const canLock = !locked && (isAdminOrWaka || s.ownerUid === uid);
                  const canUnlock = locked && isAdminOrWaka;
                  return (
                    <tr key={s.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#0E4B35]">{s.tanggal}</td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#11221B]">{s.kelas}</p>
                        <p className="text-xs text-[#5B7569]">{s.mapel || 'Harian'}</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#294236]">{s.waliKelas}</td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                        {s.totalHadir}/{s.totalIzin}/{s.totalSakit}/{s.totalAlpha}
                      </td>
                      <td className="py-3 px-3">
                        <StatusText status={s.status} />
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {canLock && (
                          <button
                            type="button"
                            onClick={() => void handleToggleLock(s)}
                            className="inline-flex h-8 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-3 text-xs font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Kunci Sesi
                          </button>
                        )}
                        {canUnlock && (
                          <button
                            type="button"
                            onClick={() => void handleToggleLock(s)}
                            className="inline-flex h-8 items-center gap-1 rounded border border-[#CFE0D6] px-3 text-xs font-semibold text-[#0E4B35] hover:bg-[#E9F3ED]"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            Buka Sesi
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Input Absensi */}
      <ModalDialog
        open={modalOpen}
        title="Catat Absensi Santri"
        subtitle="Disimpan secara atomik ke attendance_sessions & attendance_records."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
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
          </div>

          {students.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">
                Pilih dari Database Santri (Opsional)
              </label>
              <select
                value=""
                onChange={(e) => {
                  const picked = students.find((s) => s.id === e.target.value);
                  if (picked) {
                    setForm((prev) => ({
                      ...prev,
                      nisDemo: picked.nisDemo,
                      namaSantri: picked.namaSantri,
                      jenisKelamin: picked.jenisKelamin,
                      kelas: selectableClasses.includes(picked.kelasNama)
                        ? picked.kelasNama
                        : prev.kelas,
                    }));
                  }
                }}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="">-- Pilih santri untuk mengisi otomatis --</option>
                {students.filter((s) => s.statusAktif !== false).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.namaSantri} ({s.nisDemo} · {s.kelasNama})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Santri</label>
              <input
                type="text"
                value={form.namaSantri}
                onChange={(e) => setForm({ ...form, namaSantri: e.target.value })}
                placeholder="Nama santri"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Mata Pelajaran / Sesi</label>
              <input
                type="text"
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                placeholder="Harian / Tahfidz / Matematika"
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Putra / Putri</label>
              <select
                value={form.jenisKelamin}
                onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value as 'L' | 'P' })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="L">Putra (L)</option>
                <option value="P">Putri (P)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Kehadiran</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as AbsensiRecord['status'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="Hadir">Hadir</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Alpha">Alpha</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Keterangan</label>
            <input
              type="text"
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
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
              disabled={submitting || selectableClasses.length === 0}
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Absensi'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Riwayat Perubahan */}
      <ModalDialog
        open={Boolean(historyRecord)}
        title={`Riwayat Perubahan — ${historyRecord?.namaSantri || ''}`}
        subtitle={`${historyRecord?.kelas || ''} · ${historyRecord?.tanggal || ''}`}
        onClose={() => setHistoryRecord(null)}
      >
        {!historyRecord?.changeHistory || historyRecord.changeHistory.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#557063]">
            Belum ada riwayat perubahan status untuk catatan ini.
          </p>
        ) : (
          <div className="space-y-2.5 text-xs">
            {historyRecord.changeHistory.map((log, i) => (
              <div key={i} className="rounded-lg border border-[#E5EFE9] bg-[#F8FBF9] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0E4B35]">{log.actorName}</span>
                  <span className="font-mono text-[11px] text-[#5B7569]">
                    {log.timestamp.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <p className="mt-1 text-[#2B4338]">
                  Status: <span className="font-semibold">{log.fromStatus}</span> &rarr;{' '}
                  <span className="font-semibold text-[#0E4B35]">{log.toStatus}</span>
                </p>
                {log.note && <p className="mt-0.5 text-[11px] text-[#5B7569]">{log.note}</p>}
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
