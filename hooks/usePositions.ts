'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Position } from '@/lib/types';

export function usePositions() {
  return useQuery<Position[]>({ queryKey: ['positions'], queryFn: async () => {
    const response = await fetch('/api/admin/positions');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Gagal memuat jabatan.');
    return data.positions;
  } });
}

export function useSavePosition() {
  const client = useQueryClient();
  return useMutation({ mutationFn: async (input: { id?: number; name?: string; isActive?: boolean }) => {
    const response = await fetch(input.id ? `/api/admin/positions/${input.id}` : '/api/admin/positions', {
      method: input.id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Gagal menyimpan jabatan.');
    return data.position as Position;
  }, onSuccess: () => Promise.all([['positions'], ['tryouts'], ['all-tryouts'], ['package-tryouts'], ['admin-package-contents']].map((queryKey) => client.invalidateQueries({ queryKey }))) });
}
