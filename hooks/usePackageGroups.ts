'use client';

import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import type { PackageGroupsResponse, UserPackageGroup } from '@/lib/packageGroups';

export function usePackageGroups(packageId?: number) {
  const { data: session, status } = useSession();
  return useQuery<PackageGroupsResponse>({
    queryKey: ['package-groups', session?.user?.email, packageId],
    enabled: !!packageId && status === 'authenticated',
    staleTime: 0, gcTime: 0, refetchInterval: 30_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/packages/${packageId}/groups`, { signal, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat grup paket.');
      return data;
    },
  });
}

export function useUserPackageGroups(enabled = true) {
  const { data: session, status } = useSession();
  return useQuery<UserPackageGroup[]>({
    queryKey: ['package-groups', session?.user?.email, 'all'],
    enabled: enabled && status === 'authenticated',
    staleTime: 0, gcTime: 0, refetchInterval: 30_000, retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/users/me/groups', { signal, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat daftar grup peserta.');
      return data.groups;
    },
  });
}
