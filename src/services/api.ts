import type {
  AbsensiRecord,
  AdminGuruRecord,
  AdminPembelajaranDoc,
  DashboardSummary,
  DatabaseModulItem,
  DataKelas6Item,
  JadwalEntry,
  JurnalEntry,
  LaporanItem,
  MonitoringItem,
  PenilaianRecord,
  ProgramKurikulumItem,
  RoleProfile,
} from '../types/curriculum.ts';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Permintaan gagal (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const curriculumApi = {
  getRoles: () => request<RoleProfile[]>('/api/roles'),
  getDashboard: () => request<DashboardSummary>('/api/dashboard'),

  getJurnal: () => request<JurnalEntry[]>('/api/jurnal'),
  createJurnal: (payload: Partial<JurnalEntry>) =>
    request<JurnalEntry>('/api/jurnal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateJurnalStatus: (id: string, status: JurnalEntry['status']) =>
    request<JurnalEntry>(`/api/jurnal/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getAbsensi: () => request<AbsensiRecord[]>('/api/absensi'),
  createAbsensi: (payload: Partial<AbsensiRecord>) =>
    request<AbsensiRecord>('/api/absensi', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAbsensi: (id: string, status: AbsensiRecord['status'], keterangan?: string) =>
    request<AbsensiRecord>(`/api/absensi/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, keterangan }),
    }),

  getPenilaian: () => request<PenilaianRecord[]>('/api/penilaian'),
  createPenilaian: (payload: Partial<PenilaianRecord>) =>
    request<PenilaianRecord>('/api/penilaian', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminPembelajaran: () => request<AdminPembelajaranDoc[]>('/api/administrasi-pembelajaran'),
  createAdminPembelajaran: (payload: Partial<AdminPembelajaranDoc>) =>
    request<AdminPembelajaranDoc>('/api/administrasi-pembelajaran', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAdminPembelajaranStatus: (id: string, status: AdminPembelajaranDoc['status']) =>
    request<AdminPembelajaranDoc>(`/api/administrasi-pembelajaran/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getJadwal: () => request<JadwalEntry[]>('/api/jadwal'),
  createJadwal: (payload: Partial<JadwalEntry>) =>
    request<JadwalEntry>('/api/jadwal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminGuru: () => request<AdminGuruRecord[]>('/api/administrasi-guru'),
  createAdminGuru: (payload: Partial<AdminGuruRecord>) =>
    request<AdminGuruRecord>('/api/administrasi-guru', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMonitoring: () => request<MonitoringItem[]>('/api/monitoring'),
  createMonitoring: (payload: Partial<MonitoringItem>) =>
    request<MonitoringItem>('/api/monitoring', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPrograms: () => request<ProgramKurikulumItem[]>('/api/program'),
  createProgram: (payload: Partial<ProgramKurikulumItem>) =>
    request<ProgramKurikulumItem>('/api/program', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getModuls: () => request<DatabaseModulItem[]>('/api/modul'),
  createModul: (payload: Partial<DatabaseModulItem>) =>
    request<DatabaseModulItem>('/api/modul', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  downloadModul: (id: string) =>
    request<DatabaseModulItem>(`/api/modul/${id}/unduh`, {
      method: 'POST',
    }),

  getKelas6: () => request<DataKelas6Item[]>('/api/kelas-6'),
  createKelas6: (payload: Partial<DataKelas6Item>) =>
    request<DataKelas6Item>('/api/kelas-6', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLaporan: () => request<LaporanItem[]>('/api/laporan'),
  createLaporan: (payload: Partial<LaporanItem>) =>
    request<LaporanItem>('/api/laporan', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
