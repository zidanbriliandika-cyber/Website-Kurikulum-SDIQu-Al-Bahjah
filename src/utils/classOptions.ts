import type { RoleProfile } from '../types/curriculum.ts';

export const SCHOOL_CLASSES: readonly string[] = [
  'Kelas 1A',
  'Kelas 1B',
  'Kelas 2A',
  'Kelas 2B',
  'Kelas 3A',
  'Kelas 3B',
  'Kelas 4A',
  'Kelas 4B',
  'Kelas 5A',
  'Kelas 5B',
  'Kelas 6A',
  'Kelas 6B',
];

export function normalizeClassLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^kelas\s+/i.test(trimmed)) {
    const rest = trimmed.replace(/^kelas\s+/i, '').trim().toUpperCase();
    return `Kelas ${rest}`;
  }
  if (/^[1-6][A-Za-z]?$/.test(trimmed)) {
    return `Kelas ${trimmed.toUpperCase()}`;
  }
  return trimmed;
}

export function getSelectableClassesForUser(roleProfile: RoleProfile): string[] {
  if (roleProfile.role !== 'Guru') {
    return [...SCHOOL_CLASSES];
  }

  const assigned = roleProfile.assignedClasses ?? [];
  const normalized = Array.from(
    new Set(assigned.map(normalizeClassLabel).filter(Boolean))
  );
  return normalized;
}
