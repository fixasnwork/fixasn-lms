import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { validateQuestion } from '@/lib/questionValidation';

export async function POST(request: NextRequest, { params }: { params: Promise<{ tryoutId: string }> }) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const tryoutId = Number((await params).tryoutId);
  if (!Number.isSafeInteger(tryoutId) || tryoutId <= 0 || tryoutId > 2147483647) {
    return NextResponse.json({ error: 'ID tryout tidak valid.' }, { status: 400 });
  }
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: 'Data pilihan soal tidak valid.' }, { status: 400 });
  }
  const ids = body && typeof body === 'object' && 'questionIds' in body ? body.questionIds : null;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 200 ||
      ids.some((id) => typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || id > 2147483647)) {
    return NextResponse.json({ error: 'Pilih antara 1 dan 200 soal yang valid.' }, { status: 400 });
  }
  const questionIds = [...new Set<number>(ids)];
  try {
    const result = await prisma.$transaction(async (tx) => {
      // Serialize bulk additions to the same tryout, preserving append order.
      const rows = await tx.$queryRaw<{ id: number }[]>`
        SELECT id FROM tryouts WHERE id = ${tryoutId} AND "deletedAt" IS NULL FOR UPDATE
      `;
      if (rows.length === 0) return { error: 'Tryout tidak ditemukan.', status: 404 };
      const target = await tx.tryout.findUniqueOrThrow({ where: { id: tryoutId } });
      // Prevent a concurrent bank deletion from leaving a newly attached deleted question.
      await tx.$queryRaw`
        SELECT id FROM questions WHERE id IN (${Prisma.join([...questionIds].sort((a, b) => a - b))})
        AND "deletedAt" IS NULL ORDER BY id FOR SHARE
      `;
      const questions = await tx.question.findMany({
        where: { id: { in: questionIds }, deletedAt: null }, include: { options: { orderBy: { optionIndex: 'asc' } } },
      });
      if (questions.length !== questionIds.length) {
        return { error: 'Sebagian soal sudah tidak tersedia. Muat ulang bank soal.', status: 409 };
      }
      if (questions.some((question) => validateQuestion(question))) {
        return { error: 'Lengkapi soal dan kelima pilihan A–E sebelum menambahkannya ke tryout.', status: 400 };
      }
      if (questions.some((question) => target.type === 'SKB' ? question.correctAnswer == null : question.category === 'SKB')) {
        return { error: target.type === 'SKB' ? 'Semua soal SKB wajib memiliki kunci jawaban. Lengkapi kunci soal terlebih dahulu.' : 'Soal SKD wajib memiliki kategori TWK/TIU/TKP.', status: 400 };
      }
      const existing = await tx.tryoutQuestion.findMany({
        where: { tryoutId }, select: { questionId: true, sortOrder: true },
      });
      const linked = new Set(existing.map((link) => link.questionId));
      const newIds = questionIds.filter((id) => !linked.has(id));
      const lastOrder = existing.reduce((max, link) => Math.max(max, link.sortOrder), 0);
      if (newIds.length === 0) return { addedCount: 0 };
      const added = await tx.tryoutQuestion.createMany({
        data: newIds.map((questionId, index) => ({ tryoutId, questionId, sortOrder: lastOrder + index + 1,
          optionWeights: questions.find((q) => q.id === questionId)!.options.map((option, i) => {
            const question = questions.find((q) => q.id === questionId)!;
            if (target.type === 'SKB' && question.category !== 'SKB') return i === question.correctAnswer ? 5 : 0;
            return option.tkpValue ?? (question.category === 'TKP' ? 0 : i === question.correctAnswer ? (target.type === 'SKB' ? 5 : 1) : 0);
          }),
        })),
        skipDuplicates: true,
      });
      return { addedCount: added.count };
    }, { isolationLevel: 'Serializable' });
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ success: true, addedCount: result.addedCount });
  } catch {
    return NextResponse.json({ error: 'Gagal menambahkan soal. Muat ulang dan coba lagi.' }, { status: 500 });
  }
}
