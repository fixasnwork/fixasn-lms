import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { isQuestionCategory } from '@/lib/questionTopics';

export async function GET(request: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const params = request.nextUrl.searchParams;
  const page = Number(params.get('page') ?? 1);
  const search = (params.get('search') ?? '').trim();
  const category = params.get('category');
  const usage = params.get('usage');
  const position = params.get('position');
  const topic = params.get('topic');
  const used = params.get('used');
  const validId = (value: string) => Number.isSafeInteger(Number(value)) && Number(value) > 0 && Number(value) <= 2147483647;
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || search.length > 200 ||
      (category && !isQuestionCategory(category)) || (usage && !['SKD', 'SKB'].includes(usage)) ||
      (position && position !== 'unassigned' && !validId(position)) ||
      (topic && topic !== 'unassigned' && !validId(topic)) || (used && !['yes', 'no'].includes(used))) {
    return NextResponse.json({ error: 'Filter bank soal tidak valid.' }, { status: 400 });
  }
  const where: Prisma.QuestionWhereInput = {
    deletedAt: null,
    ...(search ? { question: { contains: search, mode: 'insensitive' } } : {}),
    ...(category ? { category } : {}),
    ...(usage ? { usages: { has: usage } } : {}),
    ...(position ? { positions: position === 'unassigned' ? { none: {} } : { some: { positionId: Number(position) } } } : {}),
    ...(topic ? { topicId: topic === 'unassigned' ? null : Number(topic) } : {}),
    ...(used ? { tryoutQuestions: used === 'yes' ? { some: { tryout: { deletedAt: null } } } : { none: { tryout: { deletedAt: null } } } } : {}),
  };
  try {
    const pageSize = 20;
    const [rows, total] = await prisma.$transaction([
      prisma.question.findMany({
        where, orderBy: { id: 'desc' }, skip: (page - 1) * pageSize, take: pageSize,
        include: {
          positions: { select: { positionId: true } }, topic: { select: { name: true } },
          options: { orderBy: { optionIndex: 'asc' } },
          tryoutQuestions: { select: { tryout: { select: { id: true, name: true, type: true, deletedAt: true } } } },
        },
      }),
      prisma.question.count({ where }),
    ]);
    const questions = rows.map(({ positions, topic, tryoutQuestions, ...question }) => ({
      ...question, positionIds: positions.map((item) => item.positionId), topicName: topic?.name ?? null,
      linkedTryouts: tryoutQuestions.map((link) => link.tryout),
    }));
    return NextResponse.json({ questions, total, page, pageSize });
  } catch {
    return NextResponse.json({ error: 'Gagal memuat bank soal. Coba lagi.' }, { status: 500 });
  }
}
