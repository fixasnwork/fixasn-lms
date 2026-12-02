// ─────────────────────────────────────────────
// API: GET/POST Tryout Attempts (Prisma-backed)
// ─────────────────────────────────────────────
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { lockSnapshotQuestions, makeTryoutSnapshot, snapshotInclude, snapshotJson, snapshotScoreError } from '@/lib/tryoutSnapshot';
import type { AttemptAnswer } from '@/lib/types';
import { isAvailable } from '@/lib/availability';
import { requireActiveSession } from '@/lib/routeAuth';
import { hasTryoutAccess } from '@/lib/packageAccessServer';

/**
 * GET /api/tryout-attempts?userId=X
 * GET /api/tryout-attempts?userId=X&tryoutId=Y
 *
 * Fetches all attempts for a given user, ordered by createdAt DESC.
 * Optionally filters by tryoutId.
 */
export async function GET(request: NextRequest) {
  const auth = await requireActiveSession(request);
  if (!auth.ok) return auth.response;
  const { searchParams } = request.nextUrl;
  const userId = searchParams.get('userId');
  const tryoutId = searchParams.get('tryoutId');

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  if (userId !== auth.session.user.email) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const whereClause: { userId: string; tryoutId?: number } = { userId };
  if (tryoutId) {
    whereClause.tryoutId = parseInt(tryoutId, 10);
  }

  const attempts = await prisma.tryoutAttempt.findMany({
    where: { ...whereClause, deletedAt: null },
    omit: { snapshot: true },
    include: { answers: true },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ attempts });
}

/**
 * POST /api/tryout-attempts
 *
 * Creates a new tryout attempt. Required fields: userId, userName, tryoutId.
 * Answers are stored as separate rows in the AttemptAnswer table.
 */
export async function POST(request: NextRequest) {
  const auth = await requireActiveSession(request);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => null);

  // Validate required fields at the boundary
  if (!body || typeof body !== 'object' || !body.userId || !body.userName || !body.tryoutId) {
    return NextResponse.json(
      { error: 'userId, userName, and tryoutId are required' },
      { status: 400 }
    );
  }

  body.userId = auth.session.user.email;
  body.userName = auth.session.user.name || auth.session.user.email;
  const tryoutId = Number(body.tryoutId);
  if (!Number.isInteger(tryoutId) || tryoutId <= 0 || tryoutId > 2147483647) return NextResponse.json({ error: 'ID tryout tidak valid.' }, { status: 400 });
  if (!(await hasTryoutAccess(body.userId, tryoutId))) {
    return NextResponse.json({ error: 'Masa akses paket berakhir atau belum aktif.' }, { status: 403 });
  }

  // ── Availability gate ──────────────────────────────────────────
  const tryout = await prisma.tryout.findUnique({
    where: { id: tryoutId, deletedAt: null },
    include: { _count: { select: { tryoutQuestions: true } } },
  });
  if (!tryout) {
    return NextResponse.json({ error: 'Tryout not found' }, { status: 404 });
  }
  if (!isAvailable(tryout)) {
    return NextResponse.json(
      { error: 'tryout_unavailable', reason: 'out_of_window', retryable: true },
      { status: 403 }
    );
  }

  if (tryout._count.tryoutQuestions === 0) {
    return NextResponse.json(
      { error: 'Soal tryout belum tersedia.', reason: 'no_questions', retryable: false },
      { status: 409 }
    );
  }

  // Convert answers to the correct format for the relation table
  let answerRows: Array<{ questionIndex: number; selectedOption: number }> = [];

  if (body.answers && typeof body.answers !== 'object') return NextResponse.json({ error: 'Jawaban tidak valid.' }, { status: 400 });
  if (Array.isArray(body.answers) && body.answers.some((answer: unknown) => !answer || typeof answer !== 'object' || !('questionIndex' in answer) || !('selectedOption' in answer))) return NextResponse.json({ error: 'Jawaban tidak valid.' }, { status: 400 });
  if (body.answers) {
    if (Array.isArray(body.answers)) {
      // Array format: [{ questionIndex: 0, selectedOption: 2 }]
      answerRows = body.answers.map((ans: AttemptAnswer) => ({
        questionIndex: ans.questionIndex,
        selectedOption: Math.max(-1, ans.selectedOption),
      }));
    } else {
      // Record format: {0: 2, 1: 3} (questionIndex → selectedOption)
      answerRows = Object.entries(body.answers).map(([idx, opt]) => ({
        questionIndex: parseInt(idx, 10),
        selectedOption: Math.max(-1, opt as number),
      }));
    }
  }

  if (new Set(answerRows.map((answer) => answer.questionIndex)).size !== answerRows.length) return NextResponse.json({ error: 'Jawaban soal tidak boleh duplikat.' }, { status: 400 });
  const attempt = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM tryouts WHERE id = ${tryoutId} FOR UPDATE`;
    await lockSnapshotQuestions(tx, tryoutId);
    const source = await tx.tryout.findUniqueOrThrow({ where: { id: tryoutId }, include: snapshotInclude });
    const snapshot = makeTryoutSnapshot(source);
    if (!snapshot.questions.length) return { error: 'Soal tryout belum tersedia.', status: 409, reason: 'no_questions' };
    const scoreError = snapshotScoreError(snapshot);
    if (scoreError) return { error: scoreError };
    if (answerRows.some((answer) => !Number.isInteger(answer.questionIndex) || answer.questionIndex < 0 || answer.questionIndex >= snapshot.questions.length || !Number.isInteger(answer.selectedOption) || answer.selectedOption < -1 || answer.selectedOption >= snapshot.questions[answer.questionIndex].options.length)) return { error: 'Jawaban tidak valid.' };
    return tx.tryoutAttempt.create({
      data: {
        userId: body.userId,
        userName: body.userName,
        tryoutId,
        type: source.type, snapshot: snapshotJson(snapshot),
        snapshotQuestionCount: snapshot.questions.length, snapshotDurationMin: snapshot.durationMin,
        twkScore: 0,
        tiuScore: 0,
        tkpScore: 0,
        totalScore: 0,
        answers: {
          create: answerRows,
        },
      },
      include: { answers: true },
    });
  });

  if ('error' in attempt) return NextResponse.json({ error: attempt.error, ...(attempt.reason ? { reason: attempt.reason, retryable: false } : {}) }, { status: attempt.status ?? 400 });
  return NextResponse.json({
    success: true,
    attempt: { ...attempt, snapshot: undefined },
  });
}
