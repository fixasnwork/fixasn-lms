export const BRAND_NAME = 'Zona ASN Kesehatan';

export const BRAND_PRIMARY = '#2D9CDB';

/** Upgrade the previous default while preserving custom admin colors. */
export function resolveBrandPrimary(primary?: string | null): string {
  const value = primary?.trim();
  return !value || value.toLowerCase() === '#1b3a6b' ? BRAND_PRIMARY : value;
}

/** Keep saved legacy branding compatible without changing the database. */
export function resolveBrandName(name?: string | null): string {
  const value = name?.trim();
  return !value || /^fix\s*asn$/i.test(value) ? BRAND_NAME : value;
}
