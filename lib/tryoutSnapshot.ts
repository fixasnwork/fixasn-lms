import type { Prisma } from '@prisma/client';
import type { Question, Tryout } from '@/lib/types';
import { getScore } from '@/lib/scoring';
import { resolvePassingGrade } from '@/lib/passingGrade';

export const snapshotInclude = {
  position: true,
  tryoutQuestions: {
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    include: { question: { include: { topic: true, options: { orderBy: { optionIndex: 'asc' } } } } },
  },
} satisfies Prisma.TryoutInclude;

type Source = Omit<Prisma.TryoutGetPayload<{ include: typeof snapshotInclude }>, 'passingGrade'> & { passingGrade?: unknown };
export type TryoutSnapshot = Tryout & { snapshotVersion: 1 };

export function makeTryoutSnapshot(source: Source): TryoutSnapshot {
  const type = source.type === 'SKB' ? 'SKB' : 'SKD';
  const questions: Question[] = source.tryoutQuestions.map((link) => {
    const q = link.question;
    const base: Question = {
      id: q.id, category: q.category as Question['category'],
      usages: q.usages as Question['usages'], topicId: q.topicId,
      topicName: q.topic?.name ?? null, question: q.question, questionImage: q.questionImage,
      correctAnswer: q.correctAnswer, explanation: q.explanation, explanationImage: q.explanationImage,
      options: q.options, createdAt: q.createdAt.toISOString(), updatedAt: q.updatedAt.toISOString(),
    };
    const weights = link.optionWeights.length === 5 ? link.optionWeights :
      type === 'SKB' && base.category !== 'SKB' ? base.options.map((_, i) => i === base.correctAnswer ? 5 : 0) :
      base.options.map((_, i) => getScore(base, i));
    return { ...base, sourceCategory: base.category, category: type === 'SKB' ? 'SKB' : base.category,
      optionWeights: weights, options: base.options.map((option, i) => ({ ...option, tkpValue: weights[i] })) };
  });
  return {
    snapshotVersion: 1, id: source.id, name: source.name, type,
    passingGrade: resolvePassingGrade(type, source.passingGrade),
    positionId: source.positionId, positionName: source.position?.name ?? null,
    isTrial: source.isTrial, durationMin: source.durationMin, sortOrder: source.sortOrder,
    questions, startDate: source.startDate?.toISOString() ?? null, endDate: source.endDate?.toISOString() ?? null,
    createdAt: source.createdAt.toISOString(), updatedAt: source.updatedAt.toISOString(),
  };
}

export function readTryoutSnapshot(value: unknown): TryoutSnapshot | null {
  if (!value || typeof value !== 'object' || !('snapshotVersion' in value) || value.snapshotVersion !== 1 ||
      !('questions' in value) || !Array.isArray(value.questions)) return null;
  return value as TryoutSnapshot;
}

/** Block concurrent shared-content edits while reading the question and option rows. */
export async function lockSnapshotQuestions(tx: Prisma.TransactionClient, tryoutId: number) {
  await tx.$queryRaw`SELECT q.id FROM questions q
    JOIN "tryoutQuestions" tq ON tq."questionId" = q.id
    WHERE tq."tryoutId" = ${tryoutId} ORDER BY q.id FOR SHARE OF q`;
}

export function snapshotScoreError(snapshot: TryoutSnapshot): string | null {
  const max = snapshot.questions.reduce((sum, question) => sum + Math.max(0, ...question.options.map((_, i) => getScore(question, i))), 0);
  return max > 2147483647 ? 'Total bobot soal melebihi batas penyimpanan skor. Hubungi admin.' : null;
}

export function snapshotJson(value: TryoutSnapshot): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
