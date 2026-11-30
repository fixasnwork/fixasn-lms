// ─────────────────────────────────────────────
// API: GET/POST/PUT/DELETE Questions (Prisma-backed)
// ─────────────────────────────────────────────
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { normalizeOptions, validateQuestion, type AdminQuestionInput } from '@/lib/questionValidation';
import { questionPositionCreate, validateQuestionPositions } from '@/lib/questionAdmin';
import { validateQuestionTopic } from '@/lib/questionTopics';
import { QUESTIONS, QUESTIONS_B } from '@/data/questions';
import type { Question } from '@/lib/types';

/** Seed default questions + options from static data. */
async function seedDefaults(): Promise<boolean> {
  const allDefaults = [...QUESTIONS, ...QUESTIONS_B];

  // Insert questions
  const questionRows = allDefaults.map((q) => ({
    id: q.id,
    category: q.category,
    question: q.question,
    correctAnswer: q.correctAnswer ?? null,
  }));

  try {
    await prisma.question.createMany({
      data: questionRows,
      skipDuplicates: true,
    });

    // Insert options
    const optionRows = allDefaults.flatMap((q) =>
      q.options.map((text, idx) => ({
        questionId: q.id,
        optionIndex: idx,
        optionText: text,
        tkpValue: q.tkpValues?.[idx] ?? null,
      }))
    );

    if (optionRows.length > 0) {
      await prisma.questionOption.createMany({
        data: optionRows,
        skipDuplicates: true,
      });
    }

    return true;
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const searchParams = request.nextUrl.searchParams;
  const set = searchParams.get('set'); // 'a', 'b', 'trial', or null for all

  try {
    const data = await prisma.question.findMany({
      where: { deletedAt: null },
      orderBy: { id: 'asc' },
      include: {
        positions: true, topic: true,
        options: {
          orderBy: { optionIndex: 'asc' },
        },
      },
    });

    // Fallback: seed from defaults if DB is empty
    if (!data || data.length === 0) {
      await seedDefaults();

      // Return static defaults directly after seeding
      if (set === 'a') return NextResponse.json({ questions: QUESTIONS });
      if (set === 'b') return NextResponse.json({ questions: QUESTIONS_B });
      if (set === 'trial') {
        const trial = [
          ...QUESTIONS.filter((q) => q.category === 'TWK').slice(0, 3),
          ...QUESTIONS.filter((q) => q.category === 'TIU').slice(0, 4),
          ...QUESTIONS.filter((q) => q.category === 'TKP').slice(0, 3),
        ];
        return NextResponse.json({ questions: trial });
      }
      return NextResponse.json({ questions: [...QUESTIONS, ...QUESTIONS_B] });
    }

    const questions: Question[] = data.map((row) => ({
      id: row.id,
      category: row.category as Question['category'],
      usages: row.usages as Question['usages'],
      positionIds: row.positions.map((link) => link.positionId), topicName: row.topic?.name ?? null,
      topicId: row.topicId ?? null,
      question: row.question,
      correctAnswer: row.correctAnswer ?? null,
      questionImage: row.questionImage ?? null,
      explanation: row.explanation ?? null,
      explanationImage: row.explanationImage ?? null,
      options: row.options.map((opt) => ({
        id: opt.id,
        questionId: opt.questionId,
        optionIndex: opt.optionIndex,
        optionText: opt.optionText ?? '',
        optionImage: opt.optionImage ?? null,
        tkpValue: opt.tkpValue ?? null,
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));

    // Filter by set
    if (set === 'a') {
      const setA = questions.filter((q) => q.id <= 55);
      return NextResponse.json({ questions: setA });
    }
    if (set === 'b') {
      const setB = questions.filter((q) => q.id > 55);
      return NextResponse.json({ questions: setB });
    }
    if (set === 'trial') {
      const trialQuestions = [
        ...questions.filter((q) => q.category === 'TWK').slice(0, 3),
        ...questions.filter((q) => q.category === 'TIU').slice(0, 4),
        ...questions.filter((q) => q.category === 'TKP').slice(0, 3),
      ];
      return NextResponse.json({ questions: trialQuestions });
    }

    return NextResponse.json({ questions });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function saveQuestion(request: NextRequest, editing: boolean) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const raw = await request.json().catch(() => null);
  if (!raw || typeof raw !== 'object') return NextResponse.json({ error: 'Data soal tidak valid.' }, { status: 400 });
  const body: AdminQuestionInput = { ...raw, options: Array.isArray(raw.options) ? raw.options.map((item: unknown, index: number) => typeof item === 'string' ? { optionIndex: index, optionText: item, optionImage: raw.optionImages?.[index] ?? null, tkpValue: raw.tkpValues?.[index] ?? null } : item) : raw.options };
  const error = validateQuestion(body) ?? await validateQuestionPositions(body) ?? await validateQuestionTopic(body.topicId, body.category ?? 'TWK');
  if (error) return NextResponse.json({ error }, { status: 400 });
  const id = Number(raw.id);
  if (editing && (!Number.isInteger(id) || id <= 0)) return NextResponse.json({ error: 'ID soal tidak valid.' }, { status: 400 });
  if (editing) {
    const linked = await prisma.tryoutQuestion.count({ where: { questionId: id } });
    if (linked) return NextResponse.json({ error: 'Edit soal yang digunakan tryout melalui Bank Soal agar bobot per tryout tetap terjaga.' }, { status: 409 });
  }
  const data = {
    category: body.category ?? 'TWK', usages: body.usages ?? (body.category === 'SKB' ? ['SKB'] : ['SKD']),
    topicId: body.topicId ?? null, question: body.question?.trim() ?? '', questionImage: body.questionImage || null,
    correctAnswer: body.correctAnswer ?? null, explanation: body.explanation || null, explanationImage: body.explanationImage || null,
  };
  try {
    const question = await prisma.$transaction(async (tx) => {
      const row = editing ? await tx.question.update({ where: { id, deletedAt: null }, data: { ...data, positions: { deleteMany: {}, ...questionPositionCreate(body) } } }) : await tx.question.create({ data: { ...data, positions: questionPositionCreate(body) } });
      if (editing) await tx.questionOption.deleteMany({ where: { questionId: row.id } });
      await tx.questionOption.createMany({ data: normalizeOptions(body).map((option, index) => ({ questionId: row.id, optionIndex: index, optionText: option.optionText, optionImage: option.optionImage, tkpValue: option.tkpValue })) });
      return tx.question.findUniqueOrThrow({ where: { id: row.id }, include: { options: { orderBy: { optionIndex: 'asc' } }, positions: true } });
    });
    return NextResponse.json({ success: true, question: { ...question, positionIds: question.positions.map((link) => link.positionId) } }, { status: editing ? 200 : 201 });
  } catch {
    return NextResponse.json({ error: 'Gagal menyimpan soal. Muat ulang dan coba lagi.' }, { status: 409 });
  }
}
export async function POST(request: NextRequest) { return saveQuestion(request, false); }
export async function PUT(request: NextRequest) { return saveQuestion(request, true); }
export async function DELETE(request: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;
  const id = Number(request.nextUrl.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'ID soal tidak valid.' }, { status: 400 });
  if (await prisma.tryoutQuestion.count({ where: { questionId: id } })) return NextResponse.json({ error: 'Lepaskan soal dari semua tryout sebelum menghapusnya dari bank.' }, { status: 409 });
  await prisma.question.update({ where: { id }, data: { deletedAt: new Date() } });
  return NextResponse.json({ success: true });
}
