export function normalizePhone(raw: unknown): string | null {
  if (raw == null) return null;
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 13 && digits.startsWith('86') && digits[2] === '1') {
    return digits.slice(2);
  }
  return digits;
}
