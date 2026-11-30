import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ tryoutId: string }> }) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const tryoutId = Number((await params).tryoutId);
  if (!Number.isSafeInteger(tryoutId) || tryoutId <= 0 || tryoutId > 2147483647) return NextResponse.json({ error: 'ID tryout tidak valid.' }, { status: 400 });
  const body = await request.json().catch(() => null);
  const ids: unknown = body?.questionIds;
  if (!Array.isArray(ids) || ids.some((id) => !Number.isSafeInteger(id) || id <= 0 || id > 2147483647) || new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: 'Urutan soal harus berisi ID yang valid tanpa duplikat.' }, { status: 400 });
  }
  const questionIds = ids as number[];

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Use the same parent-row lock as attach/unlink to serialize membership changes.
      await tx.$queryRaw`SELECT id FROM tryouts WHERE id = ${tryoutId} FOR UPDATE`;
      const target = await tx.tryout.findFirst({ where: { id: tryoutId, deletedAt: null }, select: { id: true } });
      if (!target) return { error: 'Tryout tidak ditemukan.', status: 404 };
      const links = await tx.tryoutQuestion.findMany({ where: { tryoutId }, select: { questionId: true } });
      const linked = new Set(links.map((link) => link.questionId));
      if (links.length !== questionIds.length || questionIds.some((id) => !linked.has(id))) return { error: 'Daftar soal sudah berubah. Muat ulang sebelum mengatur urutan.', status: 409 };
      for (const [index, questionId] of questionIds.entries()) {
        await tx.tryoutQuestion.update({ where: { tryoutId_questionId: { tryoutId, questionId } }, data: { sortOrder: index + 1 } });
      }
      return { success: true };
    });
    return NextResponse.json(result, { status: 'error' in result ? result.status : 200 });
  } catch {
    return NextResponse.json({ error: 'Gagal menyimpan urutan soal.' }, { status: 500 });
  }
}
