import React from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  Database,
  FileBarChart2,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  School,
  Target,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { NAV_ITEMS, NAV_SECTIONS } from '../../constants/navigation.ts';
import type { ModuleId } from '../../types/curriculum.ts';

const MODULE_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  'database-santri': UserRound,
  'database-kelas': School,
  jurnal: BookOpen,
  absensi: CheckSquare,
  penilaian: BarChart3,
  'administrasi-pembelajaran': FolderKanban,
  jadwal: CalendarDays,
  'administrasi-guru': Users,
  monitoring: ClipboardCheck,
  program: Target,
  modul: Database,
  'kelas-6': GraduationCap,
  laporan: FileBarChart2,
};

interface SidebarProps {
  activeModule: ModuleId;
  allowedModules: ModuleId[];
  onSelectModule: (moduleId: ModuleId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeModule,
  allowedModules,
  onSelectModule,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (id: ModuleId) => {
    onSelectModule(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#082B1E]/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[268px] shrink-0 flex-col bg-[#0A3626] text-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Navigasi Utama Kurikulum"
      >
        {/* Brand Identity */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DFB54E]/40 bg-[#0E4B35]">
              <svg
                viewBox="0 0 32 32"
                className="h-6 w-6 text-[#DFB54E]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M16 3L27 8.5V16C27 22.8 22.1 27.6 16 29.5C9.9 27.6 5 22.8 5 16V8.5L16 3Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path
                  d="M10.5 13.5C12.5 12.2 14.5 12.2 16 13.5C17.5 12.2 19.5 12.2 21.5 13.5V21C19.5 19.8 17.5 19.8 16 21C14.5 19.8 12.5 19.8 10.5 21V13.5Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold leading-tight text-white">
                SIM Kurikulum
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#DFB54E]">
                SDIQu Al-Bahjah Cirebon
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Tutup menu navigasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Institutional Motto Strip */}
        <div className="border-b border-white/10 bg-[#082B1E]/70 px-5 py-3">
          <p className="text-[11px] font-medium text-[#B7D5C5]">
            Yayasan Al-Bahjah Cabang Cirebon 1
          </p>
          <p className="mt-0.5 text-xs italic text-[#E7C671]">
            “Menyemai Generasi Mulia”
          </p>
        </div>

        {/* Scrollable Module Nav (Filtered by Role RBAC) */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_SECTIONS.map((section) => {
            const items = NAV_ITEMS.filter(
              (item) => item.section === section && allowedModules.includes(item.id)
            );
            if (items.length === 0) return null;
            return (
              <div key={section}>
                <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wide text-[#8DB59F]">
                  {section}
                </p>
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = MODULE_ICONS[item.id];
                    const isActive = activeModule === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                            isActive
                              ? 'bg-[#145D42] text-white shadow-sm ring-1 ring-[#DFB54E]/45'
                              : 'text-[#D4E6DC] hover:bg-white/8 hover:text-white'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 transition-colors ${
                              isActive
                                ? 'text-[#DFB54E]'
                                : 'text-[#8DB59F] group-hover:text-[#DFB54E]'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Footer Academic Year Info */}
        <div className="border-t border-white/10 px-5 py-3.5 text-xs text-[#A8C9B7]">
          <div className="flex items-center justify-between">
            <span>Tahun Pelajaran</span>
            <span className="font-mono font-semibold tabular-nums text-[#DFB54E]">
              2026/2027
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#84AA96]">
            SDS Islam Qurani Al-Bahjah
          </p>
        </div>
      </aside>
    </>
  );
}
