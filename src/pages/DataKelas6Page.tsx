import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type {
  DataKelas6Item,
  DiplomaRecordItem,
  GraduateRecordItem,
  RoleProfile,
  TkaResultItem,
  UserAccountRecord,
  UsResultItem,
} from '../types/curriculum.ts';
import {
  DemoNoticeStrip,
  EmptyPanel,
  ErrorPanel,
  KpiMetricTile,
  LoadingPanel,
  ModalDialog,
  StatusText,
} from '../components/ui/DataState.tsx';

type Kelas6Doc = DataKelas6Item & { nisDemo?: string; nisnDemo?: string };
type Kelas6Tab = 'santri' | 'us' | 'tka' | 'lulusan' | 'ijazah';

export function DataKelas6Page({ uid, roleProfile }: { uid: string; roleProfile: RoleProfile }) {
  const [items, setItems] = useState<Kelas6Doc[]>([]);
  const [usItems, setUsItems] = useState<UsResultItem[]>([]);
  const [tkaItems, setTkaItems] = useState<TkaResultItem[]>([]);
  const [graduates, setGraduates] = useState<GraduateRecordItem[]>([]);
  const [diplomas, setDiplomas] = useState<DiplomaRecordItem[]>([]);
  const [targetTeachers, setTargetTeachers] = useState<UserAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Kelas6Tab>('santri');
  const [rombelFilter, setRombelFilter] = useState<'Semua' | '6A' | '6B'>('Semua');

  const [modalOpen, setModalOpen] = useState(false);
  const [editSantriId, setEditSantriId] = useState<string | null>(null);
  const [usModalOpen, setUsModalOpen] = useState(false);
  const [editUsItem, setEditUsItem] = useState<UsResultItem | null>(null);
  const [tkaModalOpen, setTkaModalOpen] = useState(false);
  const [editTkaItem, setEditTkaItem] = useState<TkaResultItem | null>(null);
  const [gradModalOpen, setGradModalOpen] = useState(false);
  const [editGradItem, setEditGradItem] = useState<GraduateRecordItem | null>(null);
  const [dipModalOpen, setDipModalOpen] = useState(false);
  const [editDipItem, setEditDipItem] = useState<DiplomaRecordItem | null>(null);

  const [form, setForm] = useState({
    waliKelasUid: uid,
    namaSantri: '',
    rombel: '6A' as '6A' | '6B',
    pembimbingTahfidz: roleProfile.displayName,
    targetJuz: '3 Juz',
    capaianJuz: '2,4 Juz',
    rataAkademik: '84',
    tryOut1: '81',
    tryOut2: '85',
    statusBerkasIjazah: 'Proses Verifikasi' as DataKelas6Item['statusBerkasIjazah'],
  });

  const [usForm, setUsForm] = useState({
    waliKelasUid: uid,
    nisDemo: '',
    namaSantri: '',
    rombel: '6A' as '6A' | '6B',
    mapel: 'Matematika',
    nilaiUs: '85',
    statusLulus: 'Lulus' as UsResultItem['statusLulus'],
  });

  const [tkaForm, setTkaForm] = useState({
    waliKelasUid: uid,
    nisDemo: '',
    namaSantri: '',
    rombel: '6A' as '6A' | '6B',
    paketTka: 'Try Out Nasional II',
    literasi: '85',
    numerasi: '86',
    sains: '84',
  });

  const [gradForm, setGradForm] = useState({
    waliKelasUid: uid,
    nisDemo: '',
    namaSantri: '',
    rombel: '6A' as '6A' | '6B',
    tahunLulus: '2026/2027',
    capaianAkhirTahfidz: '3 Juz',
    statusKelulusan: 'Proses Sidang' as GraduateRecordItem['statusKelulusan'],
    tujuanLanjutan: '',
    statusMelanjutkan: 'Belum Terdata' as NonNullable<GraduateRecordItem['statusMelanjutkan']>,
  });

  const [dipForm, setDipForm] = useState({
    waliKelasUid: uid,
    nisDemo: '',
    namaSantri: '',
    rombel: '6A' as '6A' | '6B',
    nomorIjazahDemo: '',
    statusVerifikasi: 'Proses Verifikasi' as DiplomaRecordItem['statusVerifikasi'],
    tanggalTerbit: '',
    statusPengambilan: 'Belum Diambil' as NonNullable<DiplomaRecordItem['statusPengambilan']>,
    tanggalAmbil: '',
    pengambil: '',
  });

  const isAdminOrWaka =
    roleProfile.role === 'Administrator' || roleProfile.role === 'Waka Kurikulum';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [k6, us, tka, grad, dip, staff] = await Promise.all([
        firestoreService.listKelas6(roleProfile.role, uid),
        firestoreService.listUsResults(roleProfile.role, uid),
        firestoreService.listTkaResults(roleProfile.role, uid),
        firestoreService.listGraduates(roleProfile.role, uid),
        firestoreService.listDiplomas(roleProfile.role, uid),
        isAdminOrWaka
          ? firestoreService.listTargetTeachers(roleProfile.role, uid, roleProfile.displayName)
          : Promise.resolve([]),
      ]);
      setItems(k6);
      setUsItems(us);
      setTkaItems(tka);
      setGraduates(grad);
      setDiplomas(dip);
      setTargetTeachers(staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data kelas 6 dari Firestore.');
    } finally {
      setLoading(false);
    }
  }, [isAdminOrWaka, roleProfile.displayName, roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(
    () => items.filter((item) => rombelFilter === 'Semua' || item.rombel === rombelFilter),
    [items, rombelFilter]
  );
  const filteredUs = useMemo(
    () => usItems.filter((item) => rombelFilter === 'Semua' || item.rombel === rombelFilter),
    [usItems, rombelFilter]
  );
  const filteredTka = useMemo(
    () => tkaItems.filter((item) => rombelFilter === 'Semua' || item.rombel === rombelFilter),
    [tkaItems, rombelFilter]
  );
  const filteredGraduates = useMemo(
    () => graduates.filter((item) => rombelFilter === 'Semua' || item.rombel === rombelFilter),
    [graduates, rombelFilter]
  );
  const filteredDiplomas = useMemo(
    () => diplomas.filter((item) => rombelFilter === 'Semua' || item.rombel === rombelFilter),
    [diplomas, rombelFilter]
  );

  const defaultTeacher = useMemo(() => {
    return (
      targetTeachers.find(
        (s) => s.role === 'Guru' && s.assignedClasses?.some((c) => c.toUpperCase().includes('6'))
      ) ??
      targetTeachers.find((s) => s.role === 'Guru') ??
      targetTeachers[0]
    );
  }, [targetTeachers]);

  const openAddActiveTab = () => {
    const waliUid = defaultTeacher?.uid ?? uid;
    if (activeTab === 'santri') {
      setEditSantriId(null);
      setForm({
        waliKelasUid: waliUid,
        namaSantri: '',
        rombel: '6A',
        pembimbingTahfidz: defaultTeacher?.displayName ?? roleProfile.displayName,
        targetJuz: '3 Juz',
        capaianJuz: '2,4 Juz',
        rataAkademik: '84',
        tryOut1: '81',
        tryOut2: '85',
        statusBerkasIjazah: 'Proses Verifikasi',
      });
      setModalOpen(true);
    } else if (activeTab === 'us') {
      setEditUsItem(null);
      setUsForm({
        waliKelasUid: waliUid,
        nisDemo: '',
        namaSantri: '',
        rombel: '6A',
        mapel: 'Matematika',
        nilaiUs: '85',
        statusLulus: 'Lulus',
      });
      setUsModalOpen(true);
    } else if (activeTab === 'tka') {
      setEditTkaItem(null);
      setTkaForm({
        waliKelasUid: waliUid,
        nisDemo: '',
        namaSantri: '',
        rombel: '6A',
        paketTka: 'Try Out Nasional II',
        literasi: '85',
        numerasi: '86',
        sains: '84',
      });
      setTkaModalOpen(true);
    } else if (activeTab === 'lulusan') {
      setEditGradItem(null);
      setGradForm({
        waliKelasUid: waliUid,
        nisDemo: '',
        namaSantri: '',
        rombel: '6A',
        tahunLulus: '2026/2027',
        capaianAkhirTahfidz: '3 Juz',
        statusKelulusan: 'Proses Sidang',
        tujuanLanjutan: '',
        statusMelanjutkan: 'Belum Terdata',
      });
      setGradModalOpen(true);
    } else {
      setEditDipItem(null);
      setDipForm({
        waliKelasUid: waliUid,
        nisDemo: '',
        namaSantri: '',
        rombel: '6A',
        nomorIjazahDemo: `IJZ-DEMO-2027-${Date.now().toString().slice(-3)}`,
        statusVerifikasi: 'Proses Verifikasi',
        tanggalTerbit: '',
        statusPengambilan: 'Belum Diambil',
        tanggalAmbil: '',
        pengambil: '',
      });
      setDipModalOpen(true);
    }
  };

  const handleSaveSantri = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const to2 = Number(form.tryOut2) || 0;
      const kesiapanUjian: DataKelas6Item['kesiapanUjian'] =
        to2 >= 80 ? 'Siap' : to2 >= 70 ? 'Pendampingan' : 'Perlu Bimbingan';
      if (editSantriId) {
        await firestoreService.updateKelas6(editSantriId, {
          rombel: form.rombel,
          pembimbingTahfidz: form.pembimbingTahfidz,
          targetJuz: form.targetJuz,
          capaianJuz: form.capaianJuz,
          rataAkademik: Number(form.rataAkademik) || 0,
          tryOut1: Number(form.tryOut1) || 0,
          tryOut2: to2,
          kesiapanUjian,
          statusBerkasIjazah: form.statusBerkasIjazah,
        });
        setItems((prev) =>
          prev.map((it) =>
            it.id === editSantriId
              ? {
                  ...it,
                  rombel: form.rombel,
                  pembimbingTahfidz: form.pembimbingTahfidz,
                  targetJuz: form.targetJuz,
                  capaianJuz: form.capaianJuz,
                  rataAkademik: Number(form.rataAkademik) || 0,
                  tryOut1: Number(form.tryOut1) || 0,
                  tryOut2: to2,
                  kesiapanUjian,
                  statusBerkasIjazah: form.statusBerkasIjazah,
                }
              : it
          )
        );
      } else {
        const created = await firestoreService.createKelas6(uid, {
          waliKelasUid: form.waliKelasUid,
          namaSantri: form.namaSantri,
          rombel: form.rombel,
          pembimbingTahfidz: form.pembimbingTahfidz,
          targetJuz: form.targetJuz,
          capaianJuz: form.capaianJuz,
          rataAkademik: Number(form.rataAkademik) || 0,
          tryOut1: Number(form.tryOut1) || 0,
          tryOut2: to2,
          statusBerkasIjazah: form.statusBerkasIjazah,
        });
        setItems((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data santri kelas 6.');
    }
  };

  const handleSaveUs = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const nilaiUs = Number(usForm.nilaiUs) || 0;
      if (editUsItem) {
        await firestoreService.updateUsResult(editUsItem.id, nilaiUs, usForm.statusLulus);
        const predikat = nilaiUs >= 88 ? 'A' : nilaiUs >= 76 ? 'B' : nilaiUs >= 65 ? 'C' : 'D';
        setUsItems((prev) =>
          prev.map((it) =>
            it.id === editUsItem.id
              ? { ...it, nilaiUs, predikat, statusLulus: usForm.statusLulus }
              : it
          )
        );
      } else {
        const created = await firestoreService.createUsResult(uid, {
          ...usForm,
          nilaiUs,
        });
        setUsItems((prev) => [created, ...prev]);
      }
      setUsModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan hasil US.');
    }
  };

  const handleSaveTka = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const lit = Number(tkaForm.literasi) || 0;
      const num = Number(tkaForm.numerasi) || 0;
      const sai = Number(tkaForm.sains) || 0;
      if (editTkaItem) {
        await firestoreService.updateTkaResult(editTkaItem.id, {
          paketTka: tkaForm.paketTka,
          literasi: lit,
          numerasi: num,
          sains: sai,
        });
        setTkaItems((prev) =>
          prev.map((it) =>
            it.id === editTkaItem.id
              ? { ...it, paketTka: tkaForm.paketTka, literasi: lit, numerasi: num, sains: sai, nilaiTotal: lit + num + sai }
              : it
          )
        );
      } else {
        const created = await firestoreService.createTkaResult(uid, {
          ...tkaForm,
          literasi: lit,
          numerasi: num,
          sains: sai,
        });
        setTkaItems((prev) => [created, ...prev]);
      }
      setTkaModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan hasil TKA.');
    }
  };

  const handleSaveGrad = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editGradItem) {
        await firestoreService.updateGraduate(editGradItem.id, gradForm);
        setGraduates((prev) =>
          prev.map((it) => (it.id === editGradItem.id ? { ...it, ...gradForm } : it))
        );
      } else {
        const created = await firestoreService.createGraduate(uid, gradForm);
        setGraduates((prev) => [created, ...prev]);
      }
      setGradModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data kelulusan.');
    }
  };

  const handleSaveDip = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editDipItem) {
        await firestoreService.updateDiploma(editDipItem.id, dipForm);
        setDiplomas((prev) =>
          prev.map((it) => (it.id === editDipItem.id ? { ...it, ...dipForm } : it))
        );
      } else {
        const created = await firestoreService.createDiploma(uid, dipForm);
        setDiplomas((prev) => [created, ...prev]);
      }
      setDipModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data ijazah.');
    }
  };

  if (loading) return <LoadingPanel rows={5} />;
  if (error) return <ErrorPanel message={error} onRetry={loadData} />;

  const siap = items.filter((i) => i.kesiapanUjian === 'Siap').length;
  const avgTryOut2 = items.length
    ? (items.reduce((acc, cur) => acc + cur.tryOut2, 0) / items.length).toFixed(1)
    : '0.0';
  const berkasLengkap = diplomas.filter(
    (d) => d.statusVerifikasi === 'Lengkap' || d.statusVerifikasi === 'Terbit'
  ).length;

  const canAdd = isAdminOrWaka || roleProfile.canCreate;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Data Kelas 6 (Ujian Sekolah, TKA, Lulusan & Ijazah)" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiMetricTile label="Kesiapan Ujian Akhir" value={`${siap} / ${items.length}`} subtext="Santri dalam kategori siap ujian" />
        <KpiMetricTile label="Rata-Rata Try Out II" value={avgTryOut2} subtext="Pemantauan peningkatan hasil belajar" accent="gold" />
        <KpiMetricTile label="Verifikasi Ijazah & SKL" value={`${berkasLengkap} / ${diplomas.length}`} subtext="Status berkas diploma_records" />
      </div>

      <div className="rounded-xl border border-[#DCE8E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EDF4EF] pb-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
              {(
                [
                  { id: 'santri', label: 'Santri Kelas 6' },
                  { id: 'us', label: `Hasil US (${usItems.length})` },
                  { id: 'tka', label: `Hasil TKA (${tkaItems.length})` },
                  { id: 'lulusan', label: `Kelulusan (${graduates.length})` },
                  { id: 'ijazah', label: `Ijazah (${diplomas.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[#DCE8E1] bg-[#F8FBF9] p-1">
              {(['Semua', '6A', '6B'] as const).map((rombel) => (
                <button
                  key={rombel}
                  type="button"
                  onClick={() => setRombelFilter(rombel)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    rombelFilter === rombel ? 'bg-[#C99A2E] text-[#082B1E]' : 'text-[#486256] hover:text-[#0E4B35]'
                  }`}
                >
                  {rombel}
                </button>
              ))}
            </div>
          </div>

          {canAdd && (
            <button
              type="button"
              onClick={openAddActiveTab}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0E4B35] px-4 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {activeTab === 'santri'
                ? 'Tambah Santri Kelas 6'
                : activeTab === 'us'
                  ? 'Input Hasil US'
                  : activeTab === 'tka'
                    ? 'Input Hasil TKA'
                    : activeTab === 'lulusan'
                      ? 'Tambah Data Kelulusan'
                      : 'Tambah Data Ijazah'}
            </button>
          )}
        </div>

        {/* Tab 1: Santri Kelas 6 */}
        {activeTab === 'santri' &&
          (filtered.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel title="Belum Ada Data Santri Kelas 6" description="Tambahkan data santri kelas 6." />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">NIS / NISN</th>
                    <th className="py-3 px-3">Nama Santri & Rombel</th>
                    <th className="py-3 px-3">Tahfidz</th>
                    <th className="py-3 px-3 text-right">Rata Akademik</th>
                    <th className="py-3 px-3 text-right">TO 1 / TO 2</th>
                    <th className="py-3 px-3">Kesiapan</th>
                    <th className="py-3 px-3">Berkas Ijazah</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3 pr-3 font-mono text-xs tabular-nums text-[#5B7569]">
                        <p>{s.nisDemo || s.nis}</p>
                        <p className="text-[11px]">{s.nisnDemo || s.nisn}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#11221B]">{s.namaSantri}</p>
                        <p className="text-xs text-[#5B7569]">Rombel {s.rombel} · {s.pembimbingTahfidz}</p>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <span className="font-semibold text-[#0E4B35]">{s.capaianJuz}</span>
                        <span className="text-[#5B7569]"> / {s.targetJuz}</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                        {s.rataAkademik.toFixed(1)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {s.tryOut1} / <strong className="text-[#0E4B35]">{s.tryOut2}</strong>
                      </td>
                      <td className="py-3 px-3"><StatusText status={s.kesiapanUjian} /></td>
                      <td className="py-3 px-3"><StatusText status={s.statusBerkasIjazah} /></td>
                      <td className="py-3 pl-3 text-right">
                        {(isAdminOrWaka || s.waliKelasUid === uid) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditSantriId(s.id);
                              setForm({
                                waliKelasUid: s.waliKelasUid || uid,
                                namaSantri: s.namaSantri,
                                rombel: s.rombel,
                                pembimbingTahfidz: s.pembimbingTahfidz,
                                targetJuz: s.targetJuz,
                                capaianJuz: s.capaianJuz,
                                rataAkademik: String(s.rataAkademik),
                                tryOut1: String(s.tryOut1),
                                tryOut2: String(s.tryOut2),
                                statusBerkasIjazah: s.statusBerkasIjazah,
                              });
                              setModalOpen(true);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315]"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {/* Tab 2: Hasil US */}
        {activeTab === 'us' &&
          (filteredUs.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel title="Belum Ada Data Ujian Sekolah" description="Tambahkan nilai US dari koleksi us_results." />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">NIS</th>
                    <th className="py-3 px-3">Nama Santri</th>
                    <th className="py-3 px-3">Rombel & Mapel</th>
                    <th className="py-3 px-3 text-right">Nilai US</th>
                    <th className="py-3 px-3 text-right">Predikat</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {filteredUs.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3 pr-3 font-mono text-xs text-[#5B7569]">{row.nisDemo}</td>
                      <td className="py-3 px-3 font-semibold text-[#11221B]">{row.namaSantri}</td>
                      <td className="py-3 px-3 text-xs text-[#4C6459]">
                        <span className="font-semibold text-[#0E4B35]">Rombel {row.rombel}</span> · {row.mapel}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#0E4B35]">{row.nilaiUs}</td>
                      <td className="py-3 px-3 text-right font-display font-bold text-[#9F7215]">{row.predikat}</td>
                      <td className="py-3 px-3"><StatusText status={row.statusLulus} /></td>
                      <td className="py-3 pl-3 text-right">
                        {(isAdminOrWaka || row.waliKelasUid === uid) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditUsItem(row);
                              setUsForm({
                                waliKelasUid: row.waliKelasUid,
                                nisDemo: row.nisDemo,
                                namaSantri: row.namaSantri,
                                rombel: row.rombel,
                                mapel: row.mapel,
                                nilaiUs: String(row.nilaiUs),
                                statusLulus: row.statusLulus,
                              });
                              setUsModalOpen(true);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315]"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {/* Tab 3: Hasil TKA */}
        {activeTab === 'tka' &&
          (filteredTka.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel title="Belum Ada Data Hasil TKA" description="Tambahkan nilai literasi, numerasi, dan sains." />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">NIS</th>
                    <th className="py-3 px-3">Nama Santri</th>
                    <th className="py-3 px-3">Paket TKA</th>
                    <th className="py-3 px-3 text-right">Literasi</th>
                    <th className="py-3 px-3 text-right">Numerasi</th>
                    <th className="py-3 px-3 text-right">Sains</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {filteredTka.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3 pr-3 font-mono text-xs text-[#5B7569]">{row.nisDemo}</td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#11221B]">{row.namaSantri}</p>
                        <p className="text-xs text-[#5B7569]">Rombel {row.rombel}</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#4C6459]">{row.paketTka}</td>
                      <td className="py-3 px-3 text-right font-mono">{row.literasi}</td>
                      <td className="py-3 px-3 text-right font-mono">{row.numerasi}</td>
                      <td className="py-3 px-3 text-right font-mono">{row.sains}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#0E4B35]">{row.nilaiTotal}</td>
                      <td className="py-3 pl-3 text-right">
                        {(isAdminOrWaka || row.waliKelasUid === uid) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditTkaItem(row);
                              setTkaForm({
                                waliKelasUid: row.waliKelasUid,
                                nisDemo: row.nisDemo,
                                namaSantri: row.namaSantri,
                                rombel: row.rombel,
                                paketTka: row.paketTka,
                                literasi: String(row.literasi),
                                numerasi: String(row.numerasi),
                                sains: String(row.sains),
                              });
                              setTkaModalOpen(true);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315]"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {/* Tab 4: Kelulusan */}
        {activeTab === 'lulusan' &&
          (filteredGraduates.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel title="Belum Ada Data Kelulusan" description="Tambahkan data kelulusan dan tujuan lanjutan santri." />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">NIS</th>
                    <th className="py-3 px-3">Nama Santri</th>
                    <th className="py-3 px-3">Tahun & Tahfidz Akhir</th>
                    <th className="py-3 px-3">Sekolah Lanjutan</th>
                    <th className="py-3 px-3">Status Sidang</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {filteredGraduates.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3 pr-3 font-mono text-xs text-[#5B7569]">{row.nisDemo}</td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#11221B]">{row.namaSantri}</p>
                        <p className="text-xs text-[#5B7569]">Rombel {row.rombel}</p>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <span className="font-mono">{row.tahunLulus}</span> ·{' '}
                        <strong className="text-[#0E4B35]">{row.capaianAkhirTahfidz}</strong>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#4C6459]">
                        <p className="font-medium text-[#11221B]">{row.tujuanLanjutan || '-'}</p>
                        <p className="text-[11px] text-[#5B7569]">
                          {row.statusMelanjutkan || 'Belum Terdata'}
                        </p>
                      </td>
                      <td className="py-3 px-3"><StatusText status={row.statusKelulusan} /></td>
                      <td className="py-3 pl-3 text-right">
                        {(isAdminOrWaka || row.waliKelasUid === uid) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditGradItem(row);
                              setGradForm({
                                waliKelasUid: row.waliKelasUid,
                                nisDemo: row.nisDemo,
                                namaSantri: row.namaSantri,
                                rombel: row.rombel,
                                tahunLulus: row.tahunLulus,
                                capaianAkhirTahfidz: row.capaianAkhirTahfidz,
                                statusKelulusan: row.statusKelulusan,
                                tujuanLanjutan: row.tujuanLanjutan || '',
                                statusMelanjutkan: row.statusMelanjutkan || 'Belum Terdata',
                              });
                              setGradModalOpen(true);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315]"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {/* Tab 5: Ijazah */}
        {activeTab === 'ijazah' &&
          (filteredDiplomas.length === 0 ? (
            <div className="mt-4">
              <EmptyPanel title="Belum Ada Data Ijazah" description="Tambahkan pencatatan penerbitan dan pengambilan ijazah." />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-3 pr-3">NIS</th>
                    <th className="py-3 px-3">Nama Santri</th>
                    <th className="py-3 px-3">Nomor Ijazah & Terbit</th>
                    <th className="py-3 px-3">Status Verifikasi</th>
                    <th className="py-3 px-3">Pengambilan Ijazah</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {filteredDiplomas.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F8FBF9]">
                      <td className="py-3 pr-3 font-mono text-xs text-[#5B7569]">{row.nisDemo}</td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#11221B]">{row.namaSantri}</p>
                        <p className="text-xs text-[#5B7569]">Rombel {row.rombel}</p>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs">
                        <p className="font-semibold text-[#0E4B35]">{row.nomorIjazahDemo}</p>
                        <p className="text-[11px] text-[#5B7569]">Terbit: {row.tanggalTerbit || '-'}</p>
                      </td>
                      <td className="py-3 px-3"><StatusText status={row.statusVerifikasi} /></td>
                      <td className="py-3 px-3 text-xs">
                        <StatusText status={row.statusPengambilan || 'Belum Diambil'} />
                        {row.pengambil && (
                          <p className="mt-0.5 text-[11px] text-[#5B7569]">
                            {row.pengambil} ({row.tanggalAmbil || '-'})
                          </p>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {(isAdminOrWaka || row.waliKelasUid === uid) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditDipItem(row);
                              setDipForm({
                                waliKelasUid: row.waliKelasUid,
                                nisDemo: row.nisDemo,
                                namaSantri: row.namaSantri,
                                rombel: row.rombel,
                                nomorIjazahDemo: row.nomorIjazahDemo,
                                statusVerifikasi: row.statusVerifikasi,
                                tanggalTerbit: row.tanggalTerbit || '',
                                statusPengambilan: row.statusPengambilan || 'Belum Diambil',
                                tanggalAmbil: row.tanggalAmbil || '',
                                pengambil: row.pengambil || '',
                              });
                              setDipModalOpen(true);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#E5D3A7] bg-[#FBF6E8] px-2 text-[11px] font-semibold text-[#8A6315]"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>

      {/* Modal Santri Kelas 6 */}
      <ModalDialog
        open={modalOpen}
        title={editSantriId ? 'Perbarui Data Santri Kelas 6' : 'Input Pemantauan Santri Kelas 6'}
        subtitle="Data kesiapan ujian, try out, tahfidz, dan berkas ijazah."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveSantri} className="space-y-4">
          {!editSantriId && isAdminOrWaka && targetTeachers.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Wali Kelas 6</label>
              <select
                value={form.waliKelasUid}
                onChange={(e) => {
                  const s = targetTeachers.find((t) => t.uid === e.target.value);
                  setForm({
                    ...form,
                    waliKelasUid: e.target.value,
                    pembimbingTahfidz: s?.displayName ?? form.pembimbingTahfidz,
                  });
                }}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm"
              >
                {targetTeachers.map((t) => (
                  <option key={t.uid} value={t.uid}>{t.displayName} ({t.role})</option>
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
                disabled={Boolean(editSantriId)}
                onChange={(e) => setForm({ ...form, namaSantri: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm disabled:bg-[#F3F8F5]"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Rombel</label>
              <select
                value={form.rombel}
                onChange={(e) => setForm({ ...form, rombel: e.target.value as '6A' | '6B' })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm"
              >
                <option value="6A">6A</option>
                <option value="6B">6B</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Target Juz</label>
              <input
                type="text"
                value={form.targetJuz}
                onChange={(e) => setForm({ ...form, targetJuz: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Capaian Juz</label>
              <input
                type="text"
                value={form.capaianJuz}
                onChange={(e) => setForm({ ...form, capaianJuz: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'rataAkademik', label: 'Rata Akademik' },
              { key: 'tryOut1', label: 'Try Out 1' },
              { key: 'tryOut2', label: 'Try Out 2' },
            ].map((f) => (
              <div key={f.key}>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">{f.label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form[f.key as keyof typeof form]}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#CFE0D6] px-2.5 font-mono text-sm"
                />
              </div>
            ))}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Berkas Ijazah</label>
            <select
              value={form.statusBerkasIjazah}
              onChange={(e) =>
                setForm({ ...form, statusBerkasIjazah: e.target.value as DataKelas6Item['statusBerkasIjazah'] })
              }
              className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm"
            >
              <option value="Proses Verifikasi">Proses Verifikasi</option>
              <option value="Lengkap">Lengkap</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white">Simpan</button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Hasil US */}
      <ModalDialog
        open={usModalOpen}
        title={editUsItem ? 'Perbarui Nilai Ujian Sekolah' : 'Input Nilai Ujian Sekolah (US)'}
        onClose={() => setUsModalOpen(false)}
      >
        <form onSubmit={handleSaveUs} className="space-y-4">
          {!editUsItem && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">NIS</label>
                <input type="text" value={usForm.nisDemo} onChange={(e) => setUsForm({ ...usForm, nisDemo: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Santri</label>
                <input type="text" value={usForm.namaSantri} onChange={(e) => setUsForm({ ...usForm, namaSantri: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Rombel</label>
                <select value={usForm.rombel} onChange={(e) => setUsForm({ ...usForm, rombel: e.target.value as '6A' | '6B' })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                  <option value="6A">6A</option>
                  <option value="6B">6B</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Mata Pelajaran</label>
                <input type="text" value={usForm.mapel} onChange={(e) => setUsForm({ ...usForm, mapel: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" required />
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nilai US (0–100)</label>
              <input type="number" min={0} max={100} value={usForm.nilaiUs} onChange={(e) => setUsForm({ ...usForm, nilaiUs: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Kelulusan Mapel</label>
              <select value={usForm.statusLulus} onChange={(e) => setUsForm({ ...usForm, statusLulus: e.target.value as UsResultItem['statusLulus'] })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                <option value="Lulus">Lulus</option>
                <option value="Perbaikan">Perbaikan</option>
                <option value="Proses">Proses</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button type="button" onClick={() => setUsModalOpen(false)} className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white">Simpan US</button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Hasil TKA */}
      <ModalDialog
        open={tkaModalOpen}
        title={editTkaItem ? 'Perbarui Nilai TKA' : 'Input Nilai Tes Kemampuan Akademik (TKA)'}
        onClose={() => setTkaModalOpen(false)}
      >
        <form onSubmit={handleSaveTka} className="space-y-4">
          {!editTkaItem && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">NIS</label>
                <input type="text" value={tkaForm.nisDemo} onChange={(e) => setTkaForm({ ...tkaForm, nisDemo: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Santri</label>
                <input type="text" value={tkaForm.namaSantri} onChange={(e) => setTkaForm({ ...tkaForm, namaSantri: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Rombel</label>
                <select value={tkaForm.rombel} onChange={(e) => setTkaForm({ ...tkaForm, rombel: e.target.value as '6A' | '6B' })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                  <option value="6A">6A</option>
                  <option value="6B">6B</option>
                </select>
              </div>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Paket TKA</label>
            <input type="text" value={tkaForm.paketTka} onChange={(e) => setTkaForm({ ...tkaForm, paketTka: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" required />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'literasi', label: 'Literasi' },
              { key: 'numerasi', label: 'Numerasi' },
              { key: 'sains', label: 'Sains' },
            ].map((f) => (
              <div key={f.key}>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">{f.label}</label>
                <input type="number" min={0} max={100} value={tkaForm[f.key as keyof typeof tkaForm]} onChange={(e) => setTkaForm({ ...tkaForm, [f.key]: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-2.5 font-mono text-sm" required />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button type="button" onClick={() => setTkaModalOpen(false)} className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white">Simpan TKA</button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Kelulusan */}
      <ModalDialog
        open={gradModalOpen}
        title={editGradItem ? 'Perbarui Data Kelulusan' : 'Tambah Data Kelulusan Santri'}
        onClose={() => setGradModalOpen(false)}
      >
        <form onSubmit={handleSaveGrad} className="space-y-4">
          {!editGradItem && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">NIS</label>
                <input type="text" value={gradForm.nisDemo} onChange={(e) => setGradForm({ ...gradForm, nisDemo: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Santri</label>
                <input type="text" value={gradForm.namaSantri} onChange={(e) => setGradForm({ ...gradForm, namaSantri: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Rombel</label>
                <select value={gradForm.rombel} onChange={(e) => setGradForm({ ...gradForm, rombel: e.target.value as '6A' | '6B' })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                  <option value="6A">6A</option>
                  <option value="6B">6B</option>
                </select>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Capaian Tahfidz Akhir</label>
              <input type="text" value={gradForm.capaianAkhirTahfidz} onChange={(e) => setGradForm({ ...gradForm, capaianAkhirTahfidz: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Sidang Kelulusan</label>
              <select value={gradForm.statusKelulusan} onChange={(e) => setGradForm({ ...gradForm, statusKelulusan: e.target.value as GraduateRecordItem['statusKelulusan'] })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                <option value="Proses Sidang">Proses Sidang</option>
                <option value="Lulus">Lulus</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Sekolah Lanjutan (SMP/MTs/Ponpes)</label>
              <input type="text" value={gradForm.tujuanLanjutan} onChange={(e) => setGradForm({ ...gradForm, tujuanLanjutan: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Melanjutkan</label>
              <select value={gradForm.statusMelanjutkan} onChange={(e) => setGradForm({ ...gradForm, statusMelanjutkan: e.target.value as NonNullable<GraduateRecordItem['statusMelanjutkan']> })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                <option value="Belum Terdata">Belum Terdata</option>
                <option value="Proses Pendaftaran">Proses Pendaftaran</option>
                <option value="Sudah Diterima">Sudah Diterima</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button type="button" onClick={() => setGradModalOpen(false)} className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white">Simpan Kelulusan</button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Ijazah */}
      <ModalDialog
        open={dipModalOpen}
        title={editDipItem ? 'Perbarui Data Ijazah' : 'Tambah Pencatatan Ijazah'}
        onClose={() => setDipModalOpen(false)}
      >
        <form onSubmit={handleSaveDip} className="space-y-4">
          {!editDipItem && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">NIS</label>
                <input type="text" value={dipForm.nisDemo} onChange={(e) => setDipForm({ ...dipForm, nisDemo: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Santri</label>
                <input type="text" value={dipForm.namaSantri} onChange={(e) => setDipForm({ ...dipForm, namaSantri: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Rombel</label>
                <select value={dipForm.rombel} onChange={(e) => setDipForm({ ...dipForm, rombel: e.target.value as '6A' | '6B' })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                  <option value="6A">6A</option>
                  <option value="6B">6B</option>
                </select>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nomor Ijazah</label>
              <input type="text" value={dipForm.nomorIjazahDemo} onChange={(e) => setDipForm({ ...dipForm, nomorIjazahDemo: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 font-mono text-sm" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Verifikasi</label>
              <select value={dipForm.statusVerifikasi} onChange={(e) => setDipForm({ ...dipForm, statusVerifikasi: e.target.value as DiplomaRecordItem['statusVerifikasi'] })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                <option value="Proses Verifikasi">Proses Verifikasi</option>
                <option value="Lengkap">Lengkap</option>
                <option value="Terbit">Terbit</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tanggal Terbit</label>
              <input type="date" value={dipForm.tanggalTerbit} onChange={(e) => setDipForm({ ...dipForm, tanggalTerbit: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Status Pengambilan</label>
              <select value={dipForm.statusPengambilan} onChange={(e) => setDipForm({ ...dipForm, statusPengambilan: e.target.value as NonNullable<DiplomaRecordItem['statusPengambilan']> })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm">
                <option value="Belum Diambil">Belum Diambil</option>
                <option value="Sudah Diambil">Sudah Diambil</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Tanggal Ambil</label>
              <input type="date" value={dipForm.tanggalAmbil} onChange={(e) => setDipForm({ ...dipForm, tanggalAmbil: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0E4B35]">Nama Pengambil (Wali/Santri)</label>
              <input type="text" value={dipForm.pengambil} onChange={(e) => setDipForm({ ...dipForm, pengambil: e.target.value })} className="h-10 w-full rounded-lg border border-[#CFE0D6] px-3 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#EDF4EF] pt-4">
            <button type="button" onClick={() => setDipModalOpen(false)} className="rounded-lg border border-[#CFE0D6] px-4 py-2 text-xs font-semibold text-[#3C564A]">Batal</button>
            <button type="submit" className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white">Simpan Ijazah</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
