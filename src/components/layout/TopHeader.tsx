import React from 'react';
import { ArrowLeft, Database, LogOut, Menu, Users } from 'lucide-react';
import type { ModuleId, RoleProfile } from '../../types/curriculum.ts';

interface TopHeaderProps {
  moduleId: ModuleId;
  moduleTitle: string;
  roleProfile: RoleProfile;
  userEmail?: string | null;
  demoSeeded: boolean;
  seedingBusy: boolean;
  onSeedDemo: () => Promise<void>;
  onOpenUserManager: () => void;
  onLogout: () => Promise<void>;
  onBackToDashboard: () => void;
  onOpenMobileMenu: () => void;
}

export function TopHeader({
  moduleId,
  moduleTitle,
  roleProfile,
  userEmail,
  demoSeeded,
  seedingBusy,
  onSeedDemo,
  onOpenUserManager,
  onLogout,
  onBackToDashboard,
  onOpenMobileMenu,
}: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#DCE8E1] bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE8E1] text-[#0E4B35] hover:bg-[#F3F8F5] lg:hidden"
          aria-label="Buka menu navigasi"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#5A7568]">
            <button
              type="button"
              onClick={onBackToDashboard}
              className="hidden sm:inline font-medium hover:text-[#0E4B35] hover:underline whitespace-nowrap"
            >
              Dashboard Kurikulum
            </button>
            <span className="hidden sm:inline" aria-hidden="true">/</span>
            <span className="truncate font-medium text-[#9F7215]">TP 2026/2027</span>
          </div>
          <h1 className="truncate font-display text-base font-bold text-[#0E4B35] sm:text-lg">
            {moduleTitle}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {moduleId !== 'dashboard' && (
          <button
            type="button"
            onClick={onBackToDashboard}
            className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CFE0D6] bg-white px-3 text-xs font-semibold text-[#0E4B35] transition-colors hover:bg-[#E9F3ED] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Dashboard
          </button>
        )}

        {!demoSeeded && roleProfile.role === 'Administrator' && (
          <button
            type="button"
            disabled={seedingBusy}
            onClick={() => void onSeedDemo()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C99A2E] px-3 text-xs font-bold text-[#082B1E] transition-colors hover:bg-[#DFB54E] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5" />
            <span>{seedingBusy ? 'Memuat...' : 'Muat Data Demo'}</span>
          </button>
        )}

        {roleProfile.canManageRoles && (
          <button
            type="button"
            onClick={onOpenUserManager}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CFE0D6] bg-[#F6F9F7] px-3 text-xs font-semibold text-[#0E4B35] transition-colors hover:bg-[#E9F3ED] whitespace-nowrap shrink-0"
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Kelola Akun</span>
          </button>
        )}

        <div className="hidden text-right lg:block">
          <p className="text-xs font-semibold text-[#0E4B35]">
            {roleProfile.displayName} · <span className="text-[#9F7215]">{roleProfile.role}</span>
          </p>
          <p className="text-[11px] text-[#5B7569]">
            {userEmail || roleProfile.title}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onLogout()}
          title="Keluar dari akun"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE8E1] bg-white px-3 text-xs font-semibold text-[#4C6459] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
  );
}
