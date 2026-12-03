import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { questionPositionCreate, validateQuestionPositions } from '@/lib/questionAdmin';
import { requireAdmin } from '@/lib/adminAuth';
import type { Question } from '@/lib/types';
import { normalizeOptions, validateQuestion, type AdminQuestionInput as QuestionInput } from '@/lib/questionValidation';
import { validateQuestionTopic } from '@/lib/questionTopics';

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ tryoutId: string; questionId: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { tryoutId: tryoutIdParam, questionId: questionIdParam } = await params;
  const tryoutId = parseId(tryoutIdParam);
  const questionId = parseId(questionIdParam);
  if (!tryoutId || !questionId) {
    return NextResponse.json({ error: 'Valid tryoutId and questionId are required' }, { status: 400 });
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

    const link = await prisma.tryoutQuestion.findUnique({
      where: { tryoutId_questionId: { tryoutId, questionId } },
      select: { id: true },
    });
    if (!link) {
      return NextResponse.json({ error: 'Question is not linked to this tryout' }, { status: 404 });
    }

    const incompatible = await prisma.tryoutQuestion.count({ where: { questionId, tryout: body.category === 'SKB' ? { type: 'SKD' } : body.correctAnswer == null ? { type: 'SKB' } : { id: -1 } } });
    if (incompatible) return NextResponse.json({ error: 'Perubahan ini tidak sesuai dengan tryout lain yang memakai soal. Periksa kategori dan kunci.' }, { status: 409 });
    const target = await prisma.tryout.findUniqueOrThrow({ where: { id: tryoutId }, select: { type: true } });
    const options = normalizeOptions(body);
    const question = await prisma.$transaction(async (tx) => {
      const previousOptions = await tx.questionOption.findMany({ where: { questionId }, orderBy: { optionIndex: 'asc' } });
      await tx.question.update({
        where: { id: questionId },
        data: {
          category: body.category ?? 'TWK',
          usages: body.usages ?? (body.category === 'SKB' ? ['SKB'] : ['SKD']),
          ...(body.positionIds !== undefined ? { positions: { deleteMany: {}, ...questionPositionCreate(body) } } : {}),
          topicId: body.topicId ?? null,
          question: body.question ?? '',
          questionImage: body.questionImage || null,
          correctAnswer: body.correctAnswer ?? null,
          explanation: body.explanation || null,
          explanationImage: body.explanationImage || null,
        },
      });

      await tx.questionOption.deleteMany({ where: { questionId } });
      await tx.questionOption.createMany({
        data: options.map((option, index) => ({
          questionId,
          optionIndex: option.optionIndex ?? index,
          optionText: option.optionText ?? null,
          optionImage: option.optionImage ?? null,
          tkpValue: previousOptions[index]?.tkpValue ?? null,
        })),
      });

      await tx.tryoutQuestion.update({ where: { tryoutId_questionId: { tryoutId, questionId } }, data: { optionWeights: body.optionWeights ?? options.map((option) => option.tkpValue ?? 0) } });
      return tx.question.findUniqueOrThrow({
        where: { id: questionId },
        include: { positions: true, options: { orderBy: { optionIndex: 'asc' } } },
      });
    });

    const mapped = mapQuestion(question);
    const optionWeights = body.optionWeights ?? options.map((option) => option.tkpValue ?? 0);
    return NextResponse.json({ success: true, question: { ...mapped, optionWeights, options: mapped.options.map((option, i) => ({ ...option, tkpValue: optionWeights[i] })), type: target.type } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ tryoutId: string; questionId: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { tryoutId: tryoutIdParam, questionId: questionIdParam } = await params;
  const tryoutId = parseId(tryoutIdParam);
  const questionId = parseId(questionIdParam);
  if (!tryoutId || !questionId) {
    return NextResponse.json({ error: 'Valid tryoutId and questionId are required' }, { status: 400 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tryouts WHERE id = ${tryoutId} FOR UPDATE`;
      await tx.tryoutQuestion.delete({ where: { tryoutId_questionId: { tryoutId, questionId } } });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
