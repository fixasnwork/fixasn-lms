'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QuestionCatalogFilters, QuestionCatalogResponse } from '@/lib/adminQuestionCatalog';
import type { AdminQuestionInput } from '@/lib/questionValidation';

export function useAdminQuestionCatalog(filters: QuestionCatalogFilters) {
  return useQuery<QuestionCatalogResponse>({
    queryKey: ['question-bank', 'catalog', filters],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ page: String(filters.page), search: filters.search });
      for (const key of ['usage', 'category', 'position', 'topic'] as const) {
        if (filters[key] !== 'all') params.set(key, filters[key]);
      }
      const response = await fetch(`/api/admin/questions?${params}`, { signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat bank soal.');
      return data;
    },
  });
}

export function useAdminQuestionMutations() {
  const client = useQueryClient();
  const refresh = () => Promise.all([
    ['question-bank'], ['questions'], ['tryout-questions'], ['tryouts'], ['all-tryouts'], ['package-tryouts'], ['attempt'], ['dashboard', 'summary'],
  ].map((queryKey) => client.invalidateQueries({ queryKey })));
  async function request(url: string, method: string, body?: unknown) {
    const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Perubahan soal belum berhasil disimpan.');
    return data;
  }
  const save = useMutation({
    mutationFn: ({ id, input }: { id?: number; input: AdminQuestionInput }) => request('/api/questions', id ? 'PUT' : 'POST', { ...input, ...(id ? { id } : {}) }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (id: number) => request(`/api/questions?id=${id}`, 'DELETE'), onSuccess: refresh });
  return { save, remove };
}
