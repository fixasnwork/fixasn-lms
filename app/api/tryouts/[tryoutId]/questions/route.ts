import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { questionPositionCreate, validateQuestionPositions } from '@/lib/questionAdmin';
import { getScore } from '@/lib/scoring';
import { requireAdmin } from '@/lib/adminAuth';
import type { Question } from '@/lib/types';
import { normalizeOptions, validateQuestion, type AdminQuestionInput as QuestionInput } from '@/lib/questionValidation';
import { validateQuestionTopic } from '@/lib/questionTopics';

function parseTryoutId(value: string): number | null {
  const tryoutId = Number(value);
  return Number.isInteger(tryoutId) && tryoutId > 0 ? tryoutId : null;
}

function mapQuestion(row: {
  id: number;
  category: string;
  topicId?: number | null;
  question: string;
  questionImage: string | null;
  correctAnswer: number | null;
  explanation: string | null;
  explanationImage: string | null;
  createdAt: Date;
  updatedAt: Date;
  options: {
    id: number;
    questionId: number;
    optionIndex: number;
    optionText: string | null;
    optionImage: string | null;
    tkpValue: number | null;
  }[];
}): Question {
  return {
    id: row.id,
    category: row.category as Question['category'],
    topicId: row.topicId ?? null,
    question: row.question,
    questionImage: row.questionImage,
    correctAnswer: row.correctAnswer,
    explanation: row.explanation,
    explanationImage: row.explanationImage,
    usages: (row as typeof row & { usages?: Question['usages'] }).usages,
    positionIds: (row as typeof row & { positions?: { positionId: number }[] }).positions?.map((link) => link.positionId) ?? [],
    options: row.options.map((option) => ({
      id: option.id,
      questionId: option.questionId,
      optionIndex: option.optionIndex,
      optionText: option.optionText,
      optionImage: option.optionImage,
      tkpValue: option.tkpValue,
    })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ tryoutId: string }> }
) {
  // Question-bank reads are used by the admin editor. User attempts fetch
  // questions through the owned-attempt endpoint with the access-expiry gate.
  const authError = await requireAdmin();
  if (authError) return authError;

  const { tryoutId: tryoutIdParam } = await params;
  const tryoutId = parseTryoutId(tryoutIdParam);
  if (!tryoutId) {
    return NextResponse.json({ error: 'Valid tryoutId is required' }, { status: 400 });
  }

  try {
    const tryout = await prisma.tryout.findUnique({
      where: { id: tryoutId, deletedAt: null },
      select: { id: true, type: true },
    });
    if (!tryout) {
      return NextResponse.json({ error: 'Tryout not found' }, { status: 404 });
    }

    const tryoutWithQuestions = await prisma.tryout.findUnique({
      where: { id: tryoutId },
      include: {
        tryoutQuestions: {
          orderBy: { sortOrder: 'asc' as const },
          include: {
            question: {
              include: {
                positions: true,
                options: { orderBy: { optionIndex: 'asc' as const } },
              },
            },
          },
        },
      },
    });

    if (!tryoutWithQuestions) {
      return NextResponse.json({ error: 'Tryout not found' }, { status: 404 });
    }

    const questions = tryoutWithQuestions.tryoutQuestions
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((tq) => {
        const question = mapQuestion(tq.question);
        const optionWeights = tq.optionWeights.length === 5 ? tq.optionWeights : question.options.map((_, i) => tryout.type === 'SKB' ? (i === question.correctAnswer ? 5 : 0) : getScore(question, i));
        return { ...question, optionWeights, options: question.options.map((option, i) => ({ ...option, tkpValue: optionWeights[i] })) };
      });

    return NextResponse.json({ questions });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ tryoutId: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { tryoutId: tryoutIdParam } = await params;
  const tryoutId = parseTryoutId(tryoutIdParam);
  if (!tryoutId) {
    return NextResponse.json({ error: 'Valid tryoutId is required' }, { status: 400 });
  }

  try {
    const body = (await request.json()) as QuestionInput;
    const validationError = validateQuestion(body);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const positionError = await validateQuestionPositions(body);
    if (positionError) return NextResponse.json({ error: positionError }, { status: 400 });
    const topicError = await validateQuestionTopic(body.topicId, body.category ?? 'TWK');
    if (topicError) return NextResponse.json({ error: topicError }, { status: 400 });

    const tryout = await prisma.tryout.findUnique({
      where: { id: tryoutId, deletedAt: null },
      select: { id: true, type: true },
    });
    if (!tryout) {
      return NextResponse.json({ error: 'Tryout not found' }, { status: 404 });
    }

    if (tryout.type === 'SKB' && body.correctAnswer == null) return NextResponse.json({ error: 'Soal SKB wajib memiliki kunci jawaban.' }, { status: 400 });
    if (tryout.type === 'SKD' && body.category === 'SKB') return NextResponse.json({ error: 'Soal SKD wajib berkategori TWK/TIU/TKP.' }, { status: 400 });
    const options = normalizeOptions(body);

    const question = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tryouts WHERE id = ${tryoutId} FOR UPDATE`;
      const created = await tx.question.create({
        data: {
          category: body.category ?? 'TWK',
          usages: body.usages ?? (body.category === 'SKB' ? ['SKB'] : ['SKD']),
          positions: questionPositionCreate(body),
          topicId: body.topicId ?? null,
          question: body.question ?? '',
          questionImage: body.questionImage || null,
          correctAnswer: body.correctAnswer ?? null,
          explanation: body.explanation || null,
          explanationImage: body.explanationImage || null,
          options: {
            create: options.map((option, index) => ({
              optionIndex: option.optionIndex ?? index,
              optionText: option.optionText ?? null,
              optionImage: option.optionImage ?? null,
              tkpValue: option.tkpValue ?? null,
            })),
          },
        },
        include: { positions: true, options: { orderBy: { optionIndex: 'asc' } } },
      });

      const lastLink = await tx.tryoutQuestion.findFirst({
        where: { tryoutId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });

      await tx.tryoutQuestion.create({
        data: {
          tryoutId,
          questionId: created.id,
          optionWeights: body.optionWeights ?? options.map((option, index) => option.tkpValue ?? (index === body.correctAnswer ? (tryout.type === 'SKB' ? 5 : 1) : 0)),
          sortOrder: (lastLink?.sortOrder ?? 0) + 1,
        },
      });

      return created;
    });

    return NextResponse.json({ success: true, question: mapQuestion(question) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
