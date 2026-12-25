export const MIN_PASSWORD_LENGTH = 8;

export const PASSWORD_POLICY_HINT =
  'Minimal 8 karakter dengan kombinasi huruf besar, huruf kecil, dan angka.';

export function validateEmailFormat(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Masukkan alamat email Anda.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Format alamat email tidak valid.';
  }
  return null;
}

export function validatePasswordPolicy(password: string): string | null {
  if (!password) {
    return 'Masukkan kata sandi Anda.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`;
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Kata sandi harus mengandung huruf besar, huruf kecil, dan angka.';
  }
  return null;
}
