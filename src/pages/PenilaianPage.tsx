import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Edit3, Lock, Plus, Printer, Search } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type {
  AssessmentItem,
  PenilaianRecord,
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

type GradeDoc = PenilaianRecord & { nisDemo?: string };

export function PenilaianPage({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [items, setItems] = useState<GradeDoc[]>([]);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [students, setStudents] = useState<StudentMasterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<'nilai' | 'rekap' | 'instrumen'>('nilai');
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<GradeDoc | null>(null);
  const [asmModalOpen, setAsmModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectableClasses = useMemo(
    () => getSelectableClassesForUser(roleProfile),
    [roleProfile]
  );

  const isAdminOrWaka =
    roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const [form, setForm] = useState({
    nisDemo: '',
    namaSantri: '',
    kelas: selectableClasses[0] ?? '',
    mapel: 'Matematika',
    assessmentId: '',
    jenisPenilaian: 'Formatif' as AssessmentItem['jenis'],
    formatif: '85',
    tugas: '85',
    sts: '84',
    sas: '88',
    tahfidz: '90',
    guru: roleProfile.displayName,
  });

  const [editScores, setEditScores] = useState({
    formatif: '85',
    tugas: '85',
    sts: '85',
    sas: '85',
    tahfidz: '85',
  });

  const [asmForm, setAsmForm] = useState({
    judul: '',
    jenis: 'Formatif' as AssessmentItem['jenis'],
    kelas: selectableClasses[0] ?? '',
    mapel: 'Matematika',
    tanggal: new Date().toISOString().slice(0, 10),
    kkm: '75',
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      guru: roleProfile.displayName,
      kelas: selectableClasses.includes(prev.kelas)
        ? prev.kelas
        : (selectableClasses[0] ?? ''),
    }));
    setAsmForm((prev) => ({
      ...prev,
      kelas: selectableClasses.includes(prev.kelas)
        ? prev.kelas
        : (selectableClasses[0] ?? ''),
    }));
  }, [roleProfile.displayName, selectableClasses]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [data, assessmentList, stuList] = await Promise.all([
        firestoreService.listPenilaian(roleProfile.role, uid),
        firestoreService.listAssessments(roleProfile.role, uid),
        firestoreService.listStudents(roleProfile.role, uid),
      ]);
      setItems(data);
      setAssessments(assessmentList);
      setStudents(stuList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data penilaian Firestore.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const kelasList = useMemo(
    () => ['Semua', ...Array.from(new Set(items.map((i) => i.kelas)))],
    [items]
  );

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchKelas = kelasFilter === 'Semua' || item.kelas === kelasFilter;
      const q = search.trim().toLowerCase();
      const nisVal = (item.nisDemo || item.nis || '').toLowerCase();
      const matchQuery =
        !q ||
        item.namaSantri.toLowerCase().includes(q) ||
        item.mapel.toLowerCase().includes(q) ||
        nisVal.includes(q);
      return matchKelas && matchQuery;
    });
  }, [items, kelasFilter, search]);

  const rekapPerSantri = useMemo(() => {
    const grouped = new Map<
      string,
      { nis: string; namaSantri: string; kelas: string; count: number; total: number; min: number; max: number }
    >();
    filtered.forEach((g) => {
      const key = `${g.nisDemo || g.nis || g.namaSantri}-${g.kelas}`;
      const existing = grouped.get(key) ?? {
        nis: g.nisDemo || g.nis || '-',
        namaSantri: g.namaSantri,
        kelas: g.kelas,
        count: 0,
        total: 0,
        min: 100,
        max: 0,
      };
      existing.count += 1;
      existing.total += g.nilaiAkhir;
      existing.min = Math.min(existing.min, g.nilaiAkhir);
      existing.max = Math.max(existing.max, g.nilaiAkhir);
      grouped.set(key, existing);
    });
    return Array.from(grouped.values()).map((r) => {
      const avg = Math.round(r.total / r.count);
      const predikat = avg >= 88 ? 'A' : avg >= 76 ? 'B' : avg >= 65 ? 'C' : 'D';
      return { ...r, avg, predikat };
    });
  }, [filtered]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const created = await firestoreService.createPenilaian(uid, {
        nisDemo: form.nisDemo || undefined,
        namaSantri: form.namaSantri,
        kelas: form.kelas,
        mapel: form.mapel,
        assessmentId: form.assessmentId || undefined,
        jenisPenilaian: form.jenisPenilaian,
        judulPenilaian: `Penilaian ${form.jenisPenilaian} ${form.mapel} ${form.kelas}`,
        formatif: Number(form.formatif) || 0,
        tugas: Number(form.tugas) || 0,
        sts: Number(form.sts) || 0,
        sas: Number(form.sas) || 0,
        tahfidz: Number(form.tahfidz) || 0,
        guru: form.guru,
      });
      setItems((prev) => [created, ...prev]);
      if (!form.assessmentId) {
        const refreshedAssessments = await firestoreService.listAssessments(roleProfile.role, uid);
        setAssessments(refreshedAssessments);
      }
      setModalOpen(false);
      setForm((prev) => ({ ...prev, nisDemo: '', namaSantri: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan penilaian.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (g: GradeDoc) => {
    setEditItem(g);
    setEditScores({
      formatif: String(g.formatif),
      tugas: String(g.tugas ?? g.formatif),
      sts: String(g.sts),
      sas: String(g.sas),
      tahfidz: String(g.tahfidz),
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    try {
      setSubmitting(true);
      const payload = {
        formatif: Number(editScores.formatif) || 0,
        tugas: Number(editScores.tugas) || 0,
        sts: Number(editScores.sts) || 0,
        sas: Number(editScores.sas) || 0,
        tahfidz: Number(editScores.tahfidz) || 0,
      };
      const res = await firestoreService.updatePenilaian(editItem.id, payload);
      setItems((prev) =>
        prev.map((it) =>
          it.id === editItem.id
            ? { ...it, ...payload, nilaiAkhir: res.nilaiAkhir, predikat: res.predikat }
            : it
        )
      );
      setEditItem(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui nilai.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLockGrade = async (g: GradeDoc) => {
    try {
      await firestoreService.updatePenilaian(g.id, {
        formatif: g.formatif,
        tugas: g.tugas ?? g.formatif,
        sts: g.sts,
        sas: g.sas,
        tahfidz: g.tahfidz,
        status: g.status === 'Terkunci' ? 'Draf' : 'Terkunci',
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === g.id
            ? { ...it, status: g.status === 'Terkunci' ? 'Draf' : 'Terkunci' }
            : it
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunci nilai.');
    }
  };

  const handleCreateAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const created = await firestoreService.createAssessment(uid, {
        judul: asmForm.judul,
        jenis: asmForm.jenis,
        kelas: asmForm.kelas,
        mapel: asmForm.mapel,
        tanggal: asmForm.tanggal,
        kkm: Number(asmForm.kkm) || 75,
      });
      setAssessments((prev) => [created, ...prev]);
      setAsmModalOpen(false);
      setAsmForm((prev) => ({ ...prev, judul: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat instrumen penilaian.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAssessmentFinal = async (asm: AssessmentItem) => {
    const nextStatus: 'Draf' | 'Final' = asm.status === 'Final' ? 'Draf' : 'Final';
    try {
      await firestoreService.updateAssessmentStatus(asm.id, nextStatus);
      setAssessments((prev) =>
        prev.map((a) => (a.id === asm.id ? { ...a, status: nextStatus } : a))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status instrumen.');
    }
  };

  if (loading) return <LoadingPanel rows={6} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const avgScore =
    items.length > 0
      ? (items.reduce((acc, cur) => acc + cur.nilaiAkhir, 0) / items.length).toFixed(1)
      : '0.0';
  const avgTahfidz =
    items.length > 0
      ? (items.reduce((acc, cur) => acc + cur.tahfidz, 0) / items.length).toFixed(1)
      : '0.0';
  const predikatA = items.filter((i) => i.predikat === 'A').length;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Penilaian & Asesmen Santri" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile label="Rata-Rata Nilai Akhir" value={avgScore} subtext="Rumus: (Harian + Tugas + PTS + PAS + Tahfidz) / 5" />
        <KpiMetricTile label="Rata-Rata Capaian Tahfidz" value={avgTahfidz} subtext="Evaluasi setoran & tajwid" accent="gold" />
        <KpiMetricTile label="Perolehan Predikat A" value={`${predikatA} Entri`} subtext="Skor >= 88" />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#E9F3ED] p-1">
              {[
                { id: 'nilai', label: 'Daftar Nilai' },
                { id: 'rekap', label: 'Rekap Nilai Akhir per Santri' },
                { id: 'instrumen', label: `Instrumen Penilaian (${assessments.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as 'nilai' | 'rekap' | 'instrumen')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    tab === t.id ? 'bg-[#0E4B35] text-white' : 'text-[#0E4B35] hover:bg-white/60'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab !== 'instrumen' && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
                {kelasList.map((kls) => (
                  <button
                    key={kls}
                    type="button"
                    onClick={() => setKelasFilter(kls)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      kelasFilter === kls ? 'bg-[#C99A2E] text-[#082B1E]' : 'text-[#486256] hover:text-[#0E4B35]'
                    }`}
                  >
                    {kls}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {tab !== 'instrumen' && (
              <div className="relative flex-1 sm:w-52 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8478]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari santri atau mapel..."
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] bg-[#F8FBF9] pl-9 pr-3 text-xs text-[#11221B] placeholder:text-[#6B8478] focus:border-[#0E4B35] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {roleProfile.canCreate && (
              <button
                type="button"
                onClick={() => (tab === 'instrumen' ? setAsmModalOpen(true) : setModalOpen(true))}
                className="no-print inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                {tab === 'instrumen' ? 'Tambah Instrumen' : 'Input Nilai'}
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex h-10 items-center gap-2 rounded-lg border border-[#CFE0D6] bg-white px-4 text-xs font-semibold text-[#0E4B35] hover:bg-[#F3F8F5] whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              Cetak Leger
            </button>
          </div>
        </div>

        {tab === 'nilai' &&
          (filtered.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel
                title="Belum Ada Data Nilai"
                description="Tambahkan entri nilai santri baru ke koleksi grades di Cloud Firestore."
                actionLabel={roleProfile.canCreate ? 'Input Nilai Santri' : 'Reset Filter'}
                onAction={() => {
                  if (roleProfile.canCreate && items.length === 0) setModalOpen(true);
                  else {
                    setKelasFilter('Semua');
                    setSearch('');
                  }
                }}
              />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">NIS</th>
                    <th className="py-3 px-3">Nama Santri</th>
                    <th className="py-3 px-3">Kelas & Mapel</th>
                    <th className="py-3 px-2 text-right">Harian</th>
                    <th className="py-3 px-2 text-right">Tugas</th>
                    <th className="py-3 px-2 text-right">PTS</th>
                    <th className="py-3 px-2 text-right">PAS</th>
                    <th className="py-3 px-2 text-right">Tahfidz</th>
                    <th className="py-3 px-2 text-right">Akhir</th>
                    <th className="py-3 px-2 text-center">Pred</th>
                    <th className="py-3 pl-3 text-right">Status & Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {filtered.map((item) => {
                    const isLocked = item.status === 'Terkunci';
                    const canEditScore =
                      !isLocked && (isAdminOrWaka || item.ownerUid === uid);
                    return (
                      <tr key={item.id} className="hover:bg-[#F8FBF9]">
                        <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#5B7569]">
                          {item.nisDemo || item.nis}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-[#11221B]">{item.namaSantri}</p>
                          <p className="text-xs text-[#5B7569]">{item.guru}</p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-medium text-[#0E4B35]">{item.kelas}</p>
                          <p className="text-xs text-[#5B7569]">{item.mapel}</p>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums">{item.formatif}</td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums">{item.tugas ?? item.formatif}</td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums">{item.sts}</td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums">{item.sas}</td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-[#9F7215]">
                          {item.tahfidz}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums font-bold text-[#0E4B35]">
                          {item.nilaiAkhir}
                        </td>
                        <td className="py-3 px-2 text-center font-display font-bold text-[#0E4B35]">
                          {item.predikat}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-[#5B7569]">
                              {item.status || 'Draf'}
                            </span>
                            {canEditScore && (
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315] hover:bg-[#F5E9C8]"
                              >
                                <Edit3 className="h-3 w-3" />
                                Edit
                              </button>
                            )}
                            {isAdminOrWaka && (
                              <button
                                type="button"
                                onClick={() => void handleLockGrade(item)}
                                title={isLocked ? 'Buka Kunci' : 'Kunci Nilai'}
                                className="inline-flex h-7 items-center gap-1 rounded border border-[#CFE0D6] px-2 text-[11px] font-semibold text-[#0E4B35] hover:bg-[#E9F3ED]"
                              >
                                <Lock className="h-3 w-3" />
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

        {tab === 'rekap' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">NIS</th>
                  <th className="py-3 px-3">Nama Santri</th>
                  <th className="py-3 px-3">Kelas</th>
                  <th className="py-3 px-3 text-right">Jumlah Mapel</th>
                  <th className="py-3 px-3 text-right">Nilai Terendah / Tertinggi</th>
                  <th className="py-3 px-3 text-right">Rata-Rata Akhir</th>
                  <th className="py-3 pl-3 text-right">Predikat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {rekapPerSantri.map((r, idx) => (
                  <tr key={idx} className="hover:bg-[#F8FBF9]">
                    <td className="py-3 pr-3 font-mono text-xs text-[#5B7569]">{r.nis}</td>
                    <td className="py-3 px-3 font-semibold text-[#11221B]">{r.namaSantri}</td>
                    <td className="py-3 px-3 text-xs font-medium text-[#0E4B35]">{r.kelas}</td>
                    <td className="py-3 px-3 text-right font-mono text-xs">{r.count}</td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#5B7569]">
                      {r.min} / {r.max}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#0E4B35]">{r.avg}</td>
                    <td className="py-3 pl-3 text-right font-display font-bold text-[#9F7215]">{r.predikat}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'instrumen' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                  <th className="py-3 pr-3">Judul Instrumen Penilaian</th>
                  <th className="py-3 px-3">Jenis</th>
                  <th className="py-3 px-3">Kelas & Mapel</th>
                  <th className="py-3 px-3">Tanggal & KKM</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF]">
                {assessments.map((asm) => (
                  <tr key={asm.id} className="hover:bg-[#F8FBF9]">
                    <td className="py-3 pr-3 font-semibold text-[#11221B]">{asm.judul}</td>
                    <td className="py-3 px-3 text-xs font-semibold text-[#9F7215]">{asm.jenis}</td>
                    <td className="py-3 px-3 text-xs">
                      <span className="font-semibold text-[#0E4B35]">{asm.kelas}</span> · {asm.mapel}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-[#5B7569]">
                      {asm.tanggal} · KKM {asm.kkm}
                    </td>
                    <td className="py-3 px-3">
                      <StatusText status={asm.status === 'Final' ? 'Disetujui' : 'Draf'} />
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {(isAdminOrWaka || asm.ownerUid === uid) && (
                        <button
                          type="button"
                          onClick={() => void handleToggleAssessmentFinal(asm)}
                          className="inline-flex h-8 items-center gap-1 rounded border border-[#CFE0D6] px-2.5 text-xs font-semibold text-[#0E4B35] hover:bg-[#E9F3ED]"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          {asm.status === 'Final' ? 'Ubah ke Draf' : 'Finalkan'}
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

      {/* Modal Input Nilai */}
      <ModalDialog
        open={modalOpen}
        title="Input Nilai Santri"
        subtitle="Nilai akhir = rata-rata (Harian + Tugas + PTS + PAS + Tahfidz) / 5."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Santri</label>
            <input
              type="text"
              value={form.namaSantri}
              onChange={(e) => setForm({ ...form, namaSantri: e.target.value })}
              placeholder="Nama lengkap santri"
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Instrumen Penilaian</label>
              <select
                value={form.assessmentId}
                onChange={(e) => setForm({ ...form, assessmentId: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="">Buat instrumen penilaian baru otomatis</option>
                {assessments.map((asm) => (
                  <option key={asm.id} value={asm.id}>
                    {asm.judul} ({asm.jenis} · {asm.kelas})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Jenis Penilaian Baru</label>
              <select
                value={form.jenisPenilaian}
                onChange={(e) => setForm({ ...form, jenisPenilaian: e.target.value as AssessmentItem['jenis'] })}
                disabled={Boolean(form.assessmentId)}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none disabled:bg-[#F3F8F5]"
              >
                <option value="Formatif">Formatif / Harian</option>
                <option value="STS">PTS (Sumatif Tengah Semester)</option>
                <option value="SAS">PAS (Sumatif Akhir Semester)</option>
                <option value="Tahfidz">Tahfidz</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {[
              { key: 'formatif', label: 'Harian' },
              { key: 'tugas', label: 'Tugas' },
              { key: 'sts', label: 'PTS' },
              { key: 'sas', label: 'PAS' },
              { key: 'tahfidz', label: 'Tahfidz' },
            ].map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">{field.label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form[field.key as keyof typeof form]}
                  onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] px-2 text-sm font-mono tabular-nums focus:border-[#0E4B35] focus:outline-none"
                />
              </div>
            ))}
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
              {submitting ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Edit Nilai */}
      <ModalDialog
        open={Boolean(editItem)}
        title={`Edit Nilai — ${editItem?.namaSantri || ''}`}
        subtitle={`${editItem?.kelas || ''} · ${editItem?.mapel || ''}`}
        onClose={() => setEditItem(null)}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div className="grid grid-cols-5 gap-2">
            {[
              { key: 'formatif', label: 'Harian' },
              { key: 'tugas', label: 'Tugas' },
              { key: 'sts', label: 'PTS' },
              { key: 'sas', label: 'PAS' },
              { key: 'tahfidz', label: 'Tahfidz' },
            ].map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">{field.label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editScores[field.key as keyof typeof editScores]}
                  onChange={(e) => setEditScores({ ...editScores, [field.key]: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] px-2 text-sm font-mono tabular-nums focus:border-[#0E4B35] focus:outline-none"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setEditItem(null)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626]"
            >
              Simpan Pembaruan
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Tambah Instrumen Penilaian */}
      <ModalDialog
        open={asmModalOpen}
        title="Tambah Instrumen Penilaian"
        subtitle="Simpan blueprint instrumen asesmen ke koleksi assessments."
        onClose={() => setAsmModalOpen(false)}
      >
        <form onSubmit={handleCreateAssessment} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Judul Instrumen</label>
            <input
              type="text"
              value={asmForm.judul}
              onChange={(e) => setAsmForm({ ...asmForm, judul: e.target.value })}
              placeholder="Contoh: PTS Matematika Semester Ganjil"
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Jenis</label>
              <select
                value={asmForm.jenis}
                onChange={(e) => setAsmForm({ ...asmForm, jenis: e.target.value as AssessmentItem['jenis'] })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                <option value="Formatif">Formatif</option>
                <option value="STS">STS / PTS</option>
                <option value="SAS">SAS / PAS</option>
                <option value="Tahfidz">Tahfidz</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Kelas</label>
              <select
                value={asmForm.kelas}
                onChange={(e) => setAsmForm({ ...asmForm, kelas: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
              >
                {selectableClasses.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Mapel</label>
              <input
                type="text"
                value={asmForm.mapel}
                onChange={(e) => setAsmForm({ ...asmForm, mapel: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">KKM</label>
              <input
                type="number"
                min={0}
                max={100}
                value={asmForm.kkm}
                onChange={(e) => setAsmForm({ ...asmForm, kkm: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm focus:border-[#0E4B35] focus:outline-none"
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button
              type="button"
              onClick={() => setAsmModalOpen(false)}
              className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626]"
            >
              Simpan Instrumen
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
