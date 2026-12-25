import React, { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Info, Link2, Mail, Shield, UserCheck, UserPlus, UserX } from 'lucide-react';
import type { UserAccountRecord, UserRole } from '../../types/curriculum.ts';
import { ModalDialog } from '../ui/DataState.tsx';
import { firestoreService } from '../../services/firestoreService.ts';
import {
  PASSWORD_POLICY_HINT,
  validateEmailFormat,
  validatePasswordPolicy,
} from '../../utils/passwordPolicy.ts';

interface UserManagementModalProps {
  open: boolean;
  currentUid: string;
  onClose: () => void;
  onRoleUpdated: () => Promise<void>;
}

const CREATE_ROLES: UserRole[] = ['Guru', 'Waka Kurikulum', 'Kepala Sekolah', 'Administrator'];
const ALL_ROLES: UserRole[] = ['Administrator', 'Kepala Sekolah', 'Waka Kurikulum', 'Guru'];

export function UserManagementModal({
  open,
  currentUid,
  onClose,
  onRoleUpdated,
}: UserManagementModalProps) {
  const [users, setUsers] = useState<UserAccountRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [filterRole, setFilterRole] = useState<'Semua' | UserRole>('Semua');

  const [panelMode, setPanelMode] = useState<'none' | 'create' | 'link-uid'>('none');
  const [createForm, setCreateForm] = useState({
    displayName: '',
    email: '',
    password: '',
    role: 'Guru' as UserRole,
    assignedClassesText: '',
  });
  const [linkForm, setLinkForm] = useState({
    uid: '',
    displayName: '',
    email: '',
    role: 'Guru' as UserRole,
    assignedClassesText: '',
    isActive: true,
  });
  const [creating, setCreating] = useState(false);

  const [editingUser, setEditingUser] = useState<UserAccountRecord | null>(null);
  const [editForm, setEditForm] = useState({
    displayName: '',
    role: 'Guru' as UserRole,
    isActive: true,
    assignedClassesText: '',
    emailPreview: '',
  });

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    firestoreService
      .listUsers()
      .then(setUsers)
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat daftar pengguna.'))
      .finally(() => setLoading(false));
  }, [open]);

  const parseClasses = (raw: string): string[] =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (createForm.displayName.trim().length < 3) {
      setError('Nama pengguna minimal 3 karakter.');
      return;
    }
    const emailErr = validateEmailFormat(createForm.email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    const passErr = validatePasswordPolicy(createForm.password);
    if (passErr) {
      setError(passErr);
      return;
    }

    try {
      setCreating(true);
      const created = await firestoreService.adminCreateUserAccount({
        displayName: createForm.displayName,
        email: createForm.email,
        password: createForm.password,
        role: createForm.role,
        assignedClasses: parseClasses(createForm.assignedClassesText),
      });
      setUsers((prev) => [created, ...prev]);
      setCreateForm({
        displayName: '',
        email: '',
        password: '',
        role: 'Guru',
        assignedClassesText: '',
      });
      setPanelMode('none');
      setNotice(
        `Akun ${created.displayName} (${created.role}) berhasil dibuat melalui Secondary Auth tanpa memutus sesi Anda. Email verifikasi telah dikirimkan ke ${created.email}.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat akun pengguna baru.';
      if (msg.includes('auth/email-already-in-use')) {
        setError(
          'Email sudah terdaftar di Firebase Authentication. Jika akun tersebut belum memiliki dokumen profil di daftar ini, minta pemilik akun masuk sekali (untuk registrasi profil otomatis nonaktif) atau gunakan tombol "Tautkan UID Auth".'
        );
      } else if (msg.includes('auth/operation-not-allowed')) {
        setError('Provider Email & Password belum diaktifkan di Firebase Console.');
      } else {
        setError(msg);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleLinkExistingUid = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanUid = linkForm.uid.trim();
    if (!/^[a-zA-Z0-9_-]{6,128}$/.test(cleanUid)) {
      setError('Format Firebase UID tidak valid (ambil dari menu Authentication -> Users di Firebase Console).');
      return;
    }
    if (linkForm.displayName.trim().length < 3) {
      setError('Nama pengguna minimal 3 karakter.');
      return;
    }
    const emailErr = validateEmailFormat(linkForm.email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    try {
      setCreating(true);
      const linked = await firestoreService.adminLinkExistingAuthUid({
        uid: cleanUid,
        displayName: linkForm.displayName,
        email: linkForm.email,
        role: linkForm.role,
        assignedClasses: parseClasses(linkForm.assignedClassesText),
        isActive: linkForm.isActive,
      });
      setUsers((prev) => {
        const exists = prev.some((u) => u.uid === linked.uid);
        return exists ? prev.map((u) => (u.uid === linked.uid ? linked : u)) : [linked, ...prev];
      });
      setLinkForm({
        uid: '',
        displayName: '',
        email: '',
        role: 'Guru',
        assignedClassesText: '',
        isActive: true,
      });
      setPanelMode('none');
      setNotice(`Profil Firestore untuk UID ${linked.uid} (${linked.role}) berhasil dibuat/diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menautkan profil UID.');
    } finally {
      setCreating(false);
    }
  };

  const openEditor = async (target: UserAccountRecord) => {
    setError(null);
    setNotice(null);
    setPanelMode('none');
    setEditingUser(target);
    setEditForm({
      displayName: target.displayName,
      role: target.role,
      isActive: target.isActive,
      assignedClassesText: (target.assignedClasses ?? []).join(', '),
      emailPreview: target.email || 'Memuat...',
    });
    if (!target.email) {
      const privateEmail = await firestoreService.getUserPrivateEmail(target.uid);
      setEditForm((prev) => ({
        ...prev,
        emailPreview: privateEmail || 'Tidak tercatat',
      }));
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (editingUser.uid === currentUid && !editForm.isActive) {
      setError('Administrator tidak dapat menonaktifkan akunnya sendiri yang sedang aktif.');
      return;
    }

    try {
      setSavingUid(editingUser.uid);
      const assignedClasses = parseClasses(editForm.assignedClassesText);
      await firestoreService.adminUpdateUserAccount(editingUser.uid, {
        displayName: editForm.displayName,
        role: editForm.role,
        isActive: editForm.isActive,
        assignedClasses,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === editingUser.uid
            ? {
                ...u,
                displayName: editForm.displayName.trim(),
                role: editForm.role,
                isActive: editForm.isActive,
                assignedClasses,
              }
            : u
        )
      );
      if (editingUser.uid === currentUid) {
        await onRoleUpdated();
      }
      setEditingUser(null);
      setNotice('Perubahan akun pengguna berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pembaruan akun.');
    } finally {
      setSavingUid(null);
    }
  };

  const handleToggleActive = async (target: UserAccountRecord) => {
    if (target.uid === currentUid) {
      setError('Anda tidak dapat menonaktifkan akun Anda sendiri.');
      return;
    }
    const nextActive = !target.isActive;
    try {
      setSavingUid(target.uid);
      setError(null);
      await firestoreService.updateUserRole(target.uid, target.role, nextActive);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, isActive: nextActive } : u))
      );
      setNotice(
        nextActive
          ? `Akun ${target.displayName} diaktifkan kembali.`
          : `Akun ${target.displayName} dinonaktifkan. Seluruh akses data Firestore pengguna kini diblokir oleh Security Rules.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status aktif akun.');
    } finally {
      setSavingUid(null);
    }
  };

  const handleQuickRoleChange = async (target: UserAccountRecord, newRole: UserRole) => {
    try {
      setSavingUid(target.uid);
      setError(null);
      await firestoreService.updateUserRole(target.uid, newRole, target.isActive);
      setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, role: newRole } : u)));
      if (target.uid === currentUid) {
        await onRoleUpdated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui peran.');
    } finally {
      setSavingUid(null);
    }
  };

  const visibleUsers = users.filter((u) => filterRole === 'Semua' || u.role === filterRole);
  const pendingCount = users.filter((u) => !u.isActive).length;

  return (
    <ModalDialog
      open={open}
      title="Manajemen Akun & Hak Akses Pengguna (RBAC)"
      subtitle="Kelola akun 4 jabatan (Administrator, Kepala Sekolah, Waka Kurikulum, Guru), status aktivasi, dan kelas ampu."
      onClose={onClose}
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-[#C7DFD1] bg-[#E9F3ED] px-3 py-2 text-xs text-[#0E4B35]">
            {notice}
          </div>
        )}

        {/* Spark Plan Notice */}
        <div className="flex items-start gap-2 rounded-lg border border-[#E7D8B1] bg-[#FBF6E8] px-3 py-2 text-[11px] leading-relaxed text-[#6E4E0D]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9F7215]" />
          <p>
            <strong>Mode Spark Plan (Client SDK):</strong> Kata sandi tidak pernah disimpan di Firestore.
            Penghapusan akun autentikasi pengguna lain memerlukan Firebase Admin SDK/Console, sehingga untuk
            mencabut akses secara instan gunakan tombol <strong>Nonaktifkan</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#4C6459]">
            <span>
              Total: <span className="font-mono text-[#0E4B35]">{users.length}</span>
            </span>
            {pendingCount > 0 && (
              <span className="text-[#9F7215]">· {pendingCount} menunggu aktivasi</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingUser(null);
                setPanelMode((prev) => (prev === 'link-uid' ? 'none' : 'link-uid'));
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs font-semibold text-[#0E4B35] hover:bg-[#F3F8F5] whitespace-nowrap"
            >
              <Link2 className="h-3.5 w-3.5 text-[#9F7215]" />
              {panelMode === 'link-uid' ? 'Tutup Tautan' : 'Tautkan UID Auth'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingUser(null);
                setPanelMode((prev) => (prev === 'create' ? 'none' : 'create'));
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0E4B35] px-3 text-xs font-semibold text-white hover:bg-[#0A3626] whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#DFB54E]" />
              {panelMode === 'create' ? 'Tutup Form' : 'Buat Akun Baru'}
            </button>
          </div>
        </div>

        {/* Role filter strip */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
          {(['Semua', ...ALL_ROLES] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setFilterRole(r)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                filterRole === r ? 'bg-[#0E4B35] text-white' : 'text-[#486256] hover:text-[#0E4B35]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {panelMode === 'create' && (
          <form
            onSubmit={handleCreateAccount}
            className="space-y-3 rounded-xl border border-[#DCE8E1] bg-[#F8FBF9] p-4"
          >
            <p className="text-xs font-bold text-[#0E4B35]">
              Buat Akun Baru (Kepala Sekolah, Waka Kurikulum, atau Guru)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Nama Lengkap</label>
                <input
                  type="text"
                  value={createForm.displayName}
                  onChange={(e) => setCreateForm({ ...createForm, displayName: e.target.value })}
                  placeholder="Contoh: Ustdz. Fatimah"
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Alamat Email</label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="guru@sdiqualbahjah.sch.id"
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">
                  Kata Sandi Sementara (User wajib ganti/reset)
                </label>
                <input
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  placeholder="Huruf besar, kecil & angka (min. 8)"
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
                  required
                />
                <p className="mt-1 text-[10px] text-[#5B7569]">{PASSWORD_POLICY_HINT}</p>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Jabatan / Role</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as UserRole })}
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-2.5 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
                >
                  {CREATE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">
                Kelas Tanggung Jawab Guru (opsional, pisahkan koma)
              </label>
              <input
                type="text"
                value={createForm.assignedClassesText}
                onChange={(e) => setCreateForm({ ...createForm, assignedClassesText: e.target.value })}
                placeholder="Contoh: 4A, 6A"
                className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPanelMode('none')}
                className="rounded-lg border border-[#CFE0D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#4C6459]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-[#0E4B35] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
              >
                {creating ? 'Membuat Akun...' : 'Simpan & Kirim Verifikasi'}
              </button>
            </div>
          </form>
        )}

        {panelMode === 'link-uid' && (
          <form
            onSubmit={handleLinkExistingUid}
            className="space-y-3 rounded-xl border border-[#DCE8E1] bg-[#F8FBF9] p-4"
          >
            <div>
              <p className="text-xs font-bold text-[#0E4B35]">
                Tautkan Akun Auth yang Belum Memiliki Dokumen Firestore (/users/uid)
              </p>
              <p className="mt-0.5 text-[11px] text-[#5B7569]">
                Gunakan jika email sudah ada di Firebase Console Authentication namun belum tercatat di koleksi users.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Firebase UID</label>
                <input
                  type="text"
                  value={linkForm.uid}
                  onChange={(e) => setLinkForm({ ...linkForm, uid: e.target.value })}
                  placeholder="Salin UID dari Firebase Authentication"
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 font-mono text-xs focus:border-[#0E4B35] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Alamat Email</label>
                <input
                  type="email"
                  value={linkForm.email}
                  onChange={(e) => setLinkForm({ ...linkForm, email: e.target.value })}
                  placeholder="email@sdiqualbahjah.sch.id"
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Nama Lengkap</label>
                <input
                  type="text"
                  value={linkForm.displayName}
                  onChange={(e) => setLinkForm({ ...linkForm, displayName: e.target.value })}
                  placeholder="Nama Lengkap"
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Jabatan / Role</label>
                <select
                  value={linkForm.role}
                  onChange={(e) => setLinkForm({ ...linkForm, role: e.target.value as UserRole })}
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-2.5 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">
                  Kelas Tanggung Jawab
                </label>
                <input
                  type="text"
                  value={linkForm.assignedClassesText}
                  onChange={(e) => setLinkForm({ ...linkForm, assignedClassesText: e.target.value })}
                  placeholder="Contoh: 4A, 6A"
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
                />
              </div>
              <div className="flex items-end">
                <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs font-semibold text-[#0E4B35]">
                  <input
                    type="checkbox"
                    checked={linkForm.isActive}
                    onChange={(e) => setLinkForm({ ...linkForm, isActive: e.target.checked })}
                  />
                  <span>Langsung Aktifkan Akun</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPanelMode('none')}
                className="rounded-lg border border-[#CFE0D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#4C6459]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-[#0E4B35] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
              >
                {creating ? 'Menyimpan...' : 'Buat / Sinkronkan Profil'}
              </button>
            </div>
          </form>
        )}

        {editingUser && (
          <form
            onSubmit={handleSaveEdit}
            className="space-y-3 rounded-xl border border-[#DFB54E]/60 bg-[#FBF6E8]/70 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0E4B35]">
                Edit Akun: {editingUser.displayName}
              </p>
              <span className="font-mono text-[11px] text-[#70500D]">{editForm.emailPreview}</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Nama Lengkap</label>
                <input
                  type="text"
                  value={editForm.displayName}
                  onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">Role Akses</label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value as UserRole })}
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-2.5 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#0E4B35]">
                  Kelas Tanggung Jawab
                </label>
                <input
                  type="text"
                  value={editForm.assignedClassesText}
                  onChange={(e) => setEditForm({ ...editForm, assignedClassesText: e.target.value })}
                  placeholder="Contoh: 4A, 6A"
                  className="h-9 w-full rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs focus:border-[#0E4B35] focus:outline-none"
                />
              </div>
              <div className="flex items-end">
                <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs font-semibold text-[#0E4B35]">
                  <input
                    type="checkbox"
                    checked={editForm.isActive}
                    disabled={editingUser.uid === currentUid}
                    onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                  />
                  <span>Akun Aktif</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg border border-[#CFE0D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#4C6459]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingUid === editingUser.uid}
                className="rounded-lg bg-[#0E4B35] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0A3626] disabled:opacity-60"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="space-y-2">
            <div className="h-10 animate-pulse rounded bg-[#F1F7F4]" />
            <div className="h-10 animate-pulse rounded bg-[#F1F7F4]" />
          </div>
        ) : visibleUsers.length === 0 ? (
          <p className="text-xs text-[#5B7569]">Belum ada pengguna terdaftar pada filter ini.</p>
        ) : (
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {visibleUsers.map((u) => (
              <div
                key={u.uid}
                className={`flex flex-col justify-between gap-2.5 rounded-lg border p-3 sm:flex-row sm:items-center ${
                  u.isActive ? 'border-[#DCE8E1] bg-[#FAFDFB]' : 'border-red-200 bg-red-50/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 shrink-0 text-[#9F7215]" />
                    <p className="truncate text-xs font-semibold text-[#0E4B35]">
                      {u.displayName} {u.uid === currentUid ? '(Anda)' : ''}
                    </p>
                    <span
                      className={`text-[11px] font-semibold ${
                        u.isActive ? 'text-[#0E4B35]' : 'text-red-700'
                      }`}
                    >
                      · {u.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                    {typeof u.emailVerifiedStatus === 'boolean' && (
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10px] font-medium ${
                          u.emailVerifiedStatus ? 'text-[#136B44]' : 'text-[#8A6315]'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {u.emailVerifiedStatus ? 'Email Terverifikasi' : 'Belum Verifikasi Email'}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5B7569]">
                    {u.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {u.email}
                      </span>
                    )}
                    {u.authProvider && (
                      <span className="font-mono text-[10px] text-[#7D9589]">
                        ({u.authProvider === 'google.com' ? 'Google' : 'Email/Pass'})
                      </span>
                    )}
                    <span className="truncate font-mono text-[10px]">UID: {u.uid.slice(0, 14)}…</span>
                  </div>
                  {u.assignedClasses && u.assignedClasses.length > 0 && (
                    <p className="mt-0.5 text-[11px] font-medium text-[#0E4B35]">
                      Kelas ampu: {u.assignedClasses.join(', ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={u.role}
                    disabled={savingUid === u.uid}
                    onChange={(e) => void handleQuickRoleChange(u, e.target.value as UserRole)}
                    className="h-8 rounded-lg border border-[#CFE0D6] bg-white px-2 text-xs font-semibold text-[#0E4B35] focus:border-[#0E4B35] focus:outline-none disabled:opacity-60"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => void openEditor(u)}
                    title="Edit profil & kelas ampu"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#CFE0D6] bg-white px-2.5 text-xs font-semibold text-[#0E4B35] hover:bg-[#E9F3ED]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  {u.uid !== currentUid && (
                    <button
                      type="button"
                      disabled={savingUid === u.uid}
                      onClick={() => void handleToggleActive(u)}
                      title={u.isActive ? 'Nonaktifkan akun' : 'Aktifkan kembali'}
                      className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                        u.isActive
                          ? 'border-red-200 bg-white text-red-700 hover:bg-red-50'
                          : 'border-[#CFE0D6] bg-white text-[#0E4B35] hover:bg-[#E9F3ED]'
                      }`}
                    >
                      {u.isActive ? (
                        <>
                          <UserX className="h-3.5 w-3.5" />
                          Nonaktifkan
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3.5 w-3.5" />
                          Aktifkan
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end border-t border-[#EDF4EF] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0E4B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3626]"
          >
            Selesai
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
