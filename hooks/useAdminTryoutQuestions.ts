'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdminQuestionInput } from '@/lib/questionValidation';

export function useAdminTryoutQuestions(tryoutId: number) {
  const client = useQueryClient();
  const refresh = () => Promise.all([
    ['tryout-questions'], ['tryouts'], ['all-tryouts'], ['package-tryouts'], ['question-bank'], ['attempt'], ['dashboard', 'summary'],
  ].map((queryKey) => client.invalidateQueries({ queryKey })));

  async function request(path: string, method: string, body?: unknown) {
    const response = await fetch(`/api/tryouts/${tryoutId}/questions${path}`, {
      method, headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Perubahan soal belum berhasil disimpan.');
    return data;
  }

  const save = useMutation({ mutationFn: ({ id, input }: { id?: number; input: AdminQuestionInput }) => request(id ? `/${id}` : '', id ? 'PUT' : 'POST', input), onSuccess: refresh });
  const unlink = useMutation({ mutationFn: (id: number) => request(`/${id}`, 'DELETE'), onSuccess: refresh });
  const reorder = useMutation({ mutationFn: (questionIds: number[]) => request('/reorder', 'PUT', { questionIds }), onSuccess: refresh });
  return { save, unlink, reorder };
}
