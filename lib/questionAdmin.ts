import prisma from '@/lib/prisma';
import type { AdminQuestionInput } from '@/lib/questionValidation';

export async function validateQuestionPositions(body: AdminQuestionInput) {
  const ids = [...new Set(body.positionIds ?? [])];
  if (!ids.length) return null;
  // Inactive labels remain usable on existing shared questions.
  const count = await prisma.position.count({ where: { id: { in: ids } } });
  return count === ids.length ? null : 'Sebagian jabatan tidak ditemukan.';
}

export function questionPositionCreate(body: AdminQuestionInput) {
  return { create: [...new Set(body.positionIds ?? [])].map((positionId) => ({ positionId })) };
}
