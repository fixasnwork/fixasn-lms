export function validBenefits(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 50 && value.every((item) => typeof item === 'string' && item.trim().length > 0 && item.trim().length <= 300);
}
