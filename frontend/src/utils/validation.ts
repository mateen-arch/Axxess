/**
 * Shared input sanitizers & validators for clinical, intake, and provider forms.
 */

export function countDigits(value: string): number {
  return (value.match(/\d/g) || []).length;
}

/**
 * Sanitizes a free-form phone input as the user types:
 * allows digits, spaces, parentheses, hyphens, and an optional leading '+',
 * capping total digits at `maxDigits` (default 15, ITU-T E.164 max).
 */
export function sanitizePhoneInput(raw: string, maxDigits = 15): string {
  const trimmed = raw.replace(/[^\d+\s()-]/g, '');
  let digitsSeen = 0;
  let out = '';
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '+') {
      if (out.length === 0) out += ch;
      continue;
    }
    if (/\d/.test(ch)) {
      if (digitsSeen >= maxDigits) continue;
      digitsSeen++;
      out += ch;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Validates a phone or fax number:
 * - Rejects letters or invalid characters
 * - Requires between `minDigits` (default 10) and `maxDigits` (default 15) digits
 */
export function isValidPhone(value: string, minDigits = 10, maxDigits = 15): boolean {
  const clean = value.trim();
  if (!clean) return false;
  if (!/^\+?[\d\s().-]+$/.test(clean)) return false;
  const digits = countDigits(clean);
  return digits >= minDigits && digits <= maxDigits;
}

/**
 * Validates an exact 10-digit US/North American local phone/fax number (excluding country code).
 */
export function isValidPhone10(value: string): boolean {
  const clean = value.trim();
  if (!clean) return false;
  if (!/^[\d\s().-]+$/.test(clean)) return false;
  return countDigits(clean) === 10;
}

/**
 * Validates a local phone number against an optional country dial code.
 * - Rejects letters or invalid characters
 * - +1 (US/Canada/NANP) requires exactly 10 digits
 * - All other dial codes allow 7-15 digits (ITU-T E.164)
 */
export function isValidPhoneForDialCode(value: string, dialCode = '+1'): boolean {
  const clean = value.trim();
  if (!clean) return false;
  if (!/^\+?[\d\s().-]+$/.test(clean)) return false;
  const digits = countDigits(clean);
  if (dialCode === '+1') return digits === 10;
  return digits >= 7 && digits <= 15;
}

export function isValidEmail(value: string): boolean {
  const clean = value.trim();
  if (!clean) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function isValidNpi(value: string): boolean {
  return /^\d{10}$/.test(value.trim());
}

export function isValidZip(value: string, country = 'United States'): boolean {
  const clean = value.trim();
  if (!clean) return false;
  if (!country || country === 'United States' || country === 'US' || country === 'USA') {
    return /^\d{5}(-\d{4})?$/.test(clean);
  }
  return /^[A-Za-z0-9\s-]{3,10}$/.test(clean);
}
