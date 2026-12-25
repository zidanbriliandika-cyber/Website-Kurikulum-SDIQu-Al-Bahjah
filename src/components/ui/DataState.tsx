import React from 'react';
import { AlertCircle, CheckCircle2, Clock, FileWarning, RefreshCw, X } from 'lucide-react';

export function LoadingPanel({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-xl border border-[#DCE8E1] bg-white p-6">
      <div className="mb-5 h-5 w-48 animate-pulse rounded bg-[#E9F3ED]" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="h-11 w-full animate-pulse rounded-lg bg-[#F4F8F5]" />
        ))}
      </div>
    </div>
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50/60 p-6 sm:flex-row sm:items-center">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
        <div>
          <h3 className="font-display text-sm font-semibold text-red-900">Gagal Memuat Data</h3>
          <p className="mt-0.5 text-sm text-red-700">{message}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-800 transition-colors hover:bg-red-50 whitespace-nowrap"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Muat Ulang
      </button>
    </div>
  );
}

export function EmptyPanel({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-[#DCE8E1] bg-white px-6 py-12 text-center">
      <h3 className="font-display text-base font-semibold text-[#0E4B35]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4C6459]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#0E4B35] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A3626] whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function StatusText({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  let toneClass = 'text-[#3F594D]';
  let Icon = Clock;

  if (
    normalized.includes('terverifikasi') ||
    normalized.includes('disetujui') ||
    normalized.includes('terkumpul') ||
    normalized.includes('lengkap') ||
    normalized.includes('selesai') ||
    normalized.includes('hadir') ||
    normalized.includes('siap')
  ) {
    toneClass = 'text-[#136B44]';
    Icon = CheckCircle2;
  } else if (
    normalized.includes('revisi') ||
    normalized.includes('tindak lanjut') ||
    normalized.includes('belum') ||
    normalized.includes('alpha') ||
    normalized.includes('bimbingan')
  ) {
    toneClass = 'text-[#B45309]';
    Icon = FileWarning;
  } else if (normalized.includes('sakit') || normalized.includes('izin')) {
    toneClass = 'text-[#8C6514]';
    Icon = Clock;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${toneClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function DemoNoticeStrip({ moduleName }: { moduleName: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE8E1] pb-3 text-xs text-[#4B665A]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-[#0E4B35]">Data Simulasi (DEMO)</span>
        <span aria-hidden="true">·</span>
        <span>
          Modul {moduleName} menampilkan data contoh terstruktur untuk Tahun Pelajaran 2026/2027.
        </span>
      </div>
      <span className="font-mono tabular-nums text-[11px] text-[#8A6315]">
        SDS Islam Qurani Al-Bahjah · Cirebon
      </span>
    </div>
  );
}

export function KpiMetricTile({
  label,
  value,
  subtext,
  accent = 'green',
}: {
  label: string;
  value: string | number;
  subtext: string;
  accent?: 'green' | 'gold';
}) {
  return (
    <div className="rounded-xl border border-[#DCE8E1] bg-white p-5 transition-colors hover:border-[#B9D2C4]">
      <p className="text-xs font-medium text-[#4C6459]">{label}</p>
      <p
        className={`mt-2 font-display text-2xl font-bold tracking-tight tabular-nums ${
          accent === 'gold' ? 'text-[#9F7215]' : 'text-[#0E4B35]'
        }`}
      >
        {value}
      </p>
      <p className="mt-1.5 text-xs text-[#5E766B]">{subtext}</p>
    </div>
  );
}

export function ModalDialog({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#082B1E]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl border border-[#DCE8E1] bg-white shadow-xl">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E5EFE9] px-6 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#0E4B35]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[#557063]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-[#557063] transition-colors hover:bg-[#F1F7F4] hover:text-[#0E4B35]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export function ModulePageHeader({
  title,
  description,
  onBackToDashboard,
}: {
  title: string;
  description: string;
  onBackToDashboard: () => void;
}) {
  return (
    <div className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-[#DCE8E1] bg-white px-5 py-4 sm:flex-row sm:items-center">
      <div className="min-w-0">
        <h2 className="font-display text-lg font-bold text-[#0E4B35]">{title}</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-[#4C6459]">{description}</p>
      </div>
      <button
        type="button"
        onClick={onBackToDashboard}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-lg border border-[#CFE0D6] bg-[#F6F9F7] px-3 text-xs font-semibold text-[#0E4B35] transition-colors hover:bg-[#E9F3ED] sm:self-center whitespace-nowrap"
      >
        Kembali ke Dashboard
      </button>
    </div>
  );
}

