import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Database } from 'lucide-react';
import { firestoreService } from '../services/firestoreService.ts';
import type { DashboardSummary, ModuleId, RoleProfile } from '../types/curriculum.ts';
import {
  DemoNoticeStrip,
  ErrorPanel,
  KpiMetricTile,
  LoadingPanel,
  StatusText,
} from '../components/ui/DataState.tsx';
import { LearningActivityChart } from '../components/charts/LearningActivityChart.tsx';

interface DashboardPageProps {
  uid: string;
  roleProfile: RoleProfile;
  demoSeeded: boolean;
  seedingBusy: boolean;
  onSeedDemo: () => Promise<void>;
  onNavigate: (moduleId: ModuleId) => void;
}

export function DashboardPage({
  uid,
  roleProfile,
  demoSeeded,
  seedingBusy,
  onSeedDemo,
  onNavigate,
}: DashboardPageProps) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const summary = await firestoreService.getDashboardSummary(roleProfile.role, uid);
      setData(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat dashboard Firestore.');
    } finally {
      setLoading(false);
    }
  }, [roleProfile.role, uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingPanel rows={3} />
        <LoadingPanel rows={5} />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorPanel message={error ?? 'Data tidak tersedia.'} onRetry={loadData} />;
  }

  const { stats } = data;
  const adminPercent = stats.administrasiTotal > 0
    ? Math.round((stats.administrasiTerkumpul / stats.administrasiTotal) * 100)
    : 0;
  const jurnalPercent = stats.targetJurnalBulanIni > 0
    ? Math.round((stats.totalJurnalBulanIni / stats.targetJurnalBulanIni) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <DemoNoticeStrip moduleName="Dashboard Utama (Cloud Firestore)" />

      {/* Institutional Banner */}
      <section className="rounded-xl border border-[#DCE8E1] bg-[#0E4B35] p-6 text-white sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#DFB54E]">
              Yayasan Al-Bahjah Cabang Cirebon 1 · Tahun Pelajaran {data.tahunPelajaran}
            </p>
            <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight text-white sm:text-2xl [text-wrap:balance]">
              Sistem Informasi Manajemen Bidang Kurikulum SDS Islam Qurani Al-Bahjah
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#D2E6DB]">
              Integrasi administrasi guru, jurnal pembelajaran, presensi, penilaian santri, dan
              pelaporan kurikuler terpadu — <span className="italic text-[#F3D785]">“Menyemai Generasi Mulia”</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!demoSeeded && roleProfile.role === 'Administrator' && (
              <button
                type="button"
                disabled={seedingBusy}
                onClick={() => void onSeedDemo()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#C99A2E] px-4 py-2.5 text-xs font-bold text-[#082B1E] transition-colors hover:bg-[#DFB54E] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Database className="h-3.5 w-3.5" />
                {seedingBusy ? 'Mengisi Firestore...' : 'Inisialisasi Data Demo'}
              </button>
            )}

            {roleProfile.canCreate && (
              <button
                type="button"
                onClick={() => onNavigate('jurnal')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#C99A2E] px-4 py-2.5 text-xs font-bold text-[#082B1E] transition-colors hover:bg-[#DFB54E] whitespace-nowrap shrink-0"
              >
                Input Jurnal Harian
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate(roleProfile.canVerify ? 'monitoring' : 'jadwal')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              {roleProfile.canVerify ? 'Buka Monitoring Administrasi' : 'Lihat Jadwal Pelajaran'}
            </button>
          </div>
        </div>

        {/* Active Role Access Note */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3.5 text-xs text-[#CBE2D6]">
          <span>
            Peran Aktif: <strong className="text-white">{roleProfile.role}</strong> ({roleProfile.displayName})
          </span>
          <span>{roleProfile.permissionsSummary}</span>
        </div>
      </section>

      {/* 6 Core Statistics Grid */}
      <section aria-label="Statistik Utama Kurikulum">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <KpiMetricTile
            label="Statistik Guru & Asatidz"
            value={`${stats.guruAktif} / ${stats.totalGuru}`}
            subtext="Data pendidik sesuai kewenangan peran [DEMO]"
            accent="green"
          />
          <KpiMetricTile
            label="Statistik Santri Terdaftar"
            value={stats.totalSantri}
            subtext={`${stats.santriPutra} Putra · ${stats.santriPutri} Putri [DEMO]`}
            accent="green"
          />
          <KpiMetricTile
            label="Statistik Rombongan Belajar"
            value={`${stats.totalKelas} Kelas`}
            subtext="Rombel aktif di Firestore [DEMO]"
            accent="gold"
          />
          <KpiMetricTile
            label="Jurnal Pembelajaran Masuk"
            value={`${stats.totalJurnalBulanIni} / ${stats.targetJurnalBulanIni}`}
            subtext={`Ketercapaian ${jurnalPercent}% di Firestore [DEMO]`}
            accent="green"
          />
          <KpiMetricTile
            label="Rata-Rata Absensi Kehadiran"
            value={`${stats.rataKehadiranPersen}%`}
            subtext="Akumulasi catatan absensi santri [DEMO]"
            accent="green"
          />
          <KpiMetricTile
            label="Administrasi Terkumpul"
            value={`${stats.administrasiTerkumpul} / ${stats.administrasiTotal}`}
            subtext={`${adminPercent}% perangkat ajar terkumpul [DEMO]`}
            accent="gold"
          />
        </div>
      </section>

      {/* Chart + Agenda Kurikulum */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <LearningActivityChart
            weeklyData={data.aktivitasMingguan}
            monthlyData={data.aktivitasBulanan}
          />
        </div>

        <div className="rounded-xl border border-[#DCE8E1] bg-white p-6 xl:col-span-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#EDF4EF] pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0E4B35]">
                Agenda Kurikulum
              </h2>
              <p className="mt-0.5 text-xs text-[#557063]">
                Jadwal kegiatan akademik terdekat TP {data.tahunPelajaran}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('program')}
              className="text-xs font-semibold text-[#0E4B35] hover:text-[#9F7215] whitespace-nowrap shrink-0"
            >
              Lihat Program
            </button>
          </div>

          {data.agendaKurikulum.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5B7569]">
              Belum ada program/agenda di Firestore. Klik &ldquo;Muat Data Demo&rdquo; atau tambahkan di menu Program Kurikulum.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#EDF4EF]">
              {data.agendaKurikulum.map((agenda) => (
                <div key={agenda.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#5A7568]">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#9F7215]" />
                        <span className="font-mono tabular-nums font-medium text-[#0E4B35]">
                          {agenda.tanggal}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{agenda.unit}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#11221B]">
                        {agenda.judul}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5B7569]">
                        Penanggung jawab: {agenda.penanggungJawab}
                      </p>
                    </div>
                    <StatusText status={agenda.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Ringkasan Per Jenjang + Pengumpulan Administrasi Terbaru */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-[#DCE8E1] bg-white p-6 xl:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-[#EDF4EF] pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0E4B35]">
                Rekapitulasi Aktivitas per Kelas
              </h2>
              <p className="mt-0.5 text-xs text-[#557063]">
                Kehadiran santri, jurnal masuk, dan progres administrasi pembelajaran [DEMO].
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kelas-6')}
              className="text-xs font-semibold text-[#0E4B35] hover:text-[#9F7215] whitespace-nowrap shrink-0"
            >
              Fokus Kelas 6
            </button>
          </div>

          {data.ringkasanKelas.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5B7569]">
              Belum ada data kelas di Firestore untuk akun Anda.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DCE8E1] text-xs font-semibold text-[#4C6459]">
                    <th className="py-2.5 pr-3">Kelas</th>
                    <th className="py-2.5 px-3 text-right">Santri</th>
                    <th className="py-2.5 px-3 text-right">Kehadiran</th>
                    <th className="py-2.5 px-3 text-right">Jurnal</th>
                    <th className="py-2.5 pl-3 text-right">Progres Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4EF]">
                  {data.ringkasanKelas.map((row) => (
                    <tr key={row.kelas} className="hover:bg-[#F7FAF8]">
                      <td className="py-3 pr-3 font-semibold text-[#0E4B35]">{row.kelas}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#2A4237]">
                        {row.jumlahSantri}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#2A4237]">
                        {row.kehadiranPersen.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#2A4237]">
                        {row.jurnalMasuk}
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-2.5">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-[#E5EFE9]">
                            <div
                              className="h-full rounded-full bg-[#0E4B35]"
                              style={{ width: `${row.progresAdminPersen}%` }}
                            />
                          </div>
                          <span className="w-10 text-right font-mono text-xs font-semibold tabular-nums text-[#0E4B35]">
                            {row.progresAdminPersen}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#DCE8E1] bg-white p-6 xl:col-span-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#EDF4EF] pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0E4B35]">
                Administrasi Terbaru
              </h2>
              <p className="mt-0.5 text-xs text-[#557063]">
                Status pengumpulan perangkat ajar guru [DEMO].
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('administrasi-pembelajaran')}
              className="text-xs font-semibold text-[#0E4B35] hover:text-[#9F7215] whitespace-nowrap shrink-0"
            >
              Kelola Berkas
            </button>
          </div>

          {data.pengumpulanTerbaru.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5B7569]">
              Belum ada perangkat ajar yang diunggah ke Firestore.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#EDF4EF]">
              {data.pengumpulanTerbaru.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#11221B]">{item.dokumen}</p>
                    <p className="mt-0.5 text-xs text-[#5A7568]">
                      {item.guru} · {item.kelas} · <span className="font-mono tabular-nums">{item.waktu}</span>
                    </p>
                  </div>
                  <StatusText status={item.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
