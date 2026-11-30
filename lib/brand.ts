export const BRAND_NAME = 'Zona ASN Kesehatan';

/** Keep saved legacy branding compatible without changing the database. */
export function resolveBrandName(name?: string | null): string {
  const value = name?.trim();
  return !value || /^fix\s*asn$/i.test(value) ? BRAND_NAME : value;
}
