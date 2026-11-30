import type { Tryout, TryoutType } from '@/lib/types';

export interface PackageContentSummary {
  types: TryoutType[];
  positions: { id: number; name: string }[];
  hasUnassignedPosition: boolean;
}

export function summarizePackageContent(tryouts: Pick<Tryout, 'type' | 'positionId' | 'positionName'>[]): PackageContentSummary {
  const types = new Set<TryoutType>();
  const positions = new Map<number, string>();
  let hasUnassignedPosition = false;
  for (const tryout of tryouts) {
    const type = tryout.type ?? 'SKD';
    types.add(type);
    if (type === 'SKB') {
      if (tryout.positionId != null && tryout.positionName) positions.set(tryout.positionId, tryout.positionName);
      else hasUnassignedPosition = true;
    }
  }
  return {
    types: (['SKD', 'SKB'] as const).filter((type) => types.has(type)),
    positions: [...positions].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'id-ID')),
    hasUnassignedPosition,
  };
}
