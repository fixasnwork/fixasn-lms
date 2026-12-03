import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { makeTryoutSnapshot, readTryoutSnapshot, snapshotInclude } from '@/lib/tryoutSnapshot';
import { calculateScoring } from '@/lib/scoring';
import { requireActiveSession } from '@/lib/routeAuth';
import { hasTryoutAccess } from '@/lib/packageAccessServer';

export async function GET(request: NextRequest, { params }: { params: Promise<{ attemptId: string }> }) {
  const authResult = await requireActiveSession(request);
  if (!authResult.ok) return authResult.response;
  const { attemptId } = await params;
  const attempt = await prisma.tryoutAttempt.findFirst({
    where: { id: attemptId, userId: authResult.session.user.email, deletedAt: null },
    include: { answers: { orderBy: { questionIndex: 'asc' } } },
  });
  if (!attempt) return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
  if (!(await hasTryoutAccess(authResult.session.user.email, attempt.tryoutId))) return NextResponse.json({ error: 'Masa akses paket berakhir atau belum aktif.' }, { status: 403 });
  const frozen = readTryoutSnapshot(attempt.snapshot);
  const version = frozen ?? makeTryoutSnapshot(await prisma.tryout.findUniqueOrThrow({ where: { id: attempt.tryoutId }, include: snapshotInclude }));
  // A legacy attempt must never inherit a target edited after it was started.
  if (!frozen) {
    delete version.passingGrade;
    if (attempt.type === 'SKB') version.passingGradeUnavailable = true;
    else version.passingGradeUsesCurrentQuestions = true;
  }
  const answers = Object.fromEntries(attempt.answers.map((answer) => [answer.questionIndex, answer.selectedOption]));
  const raguRagu = Object.fromEntries(attempt.answers.map((answer) => [answer.questionIndex, answer.raguRagu]));
  return NextResponse.json({ attempt: {
    id: attempt.id, userId: attempt.userId, tryoutId: attempt.tryoutId,
    twkScore: attempt.twkScore, tiuScore: attempt.tiuScore, tkpScore: attempt.tkpScore, totalScore: attempt.totalScore,
    timeLeftSeconds: attempt.timeLeftSeconds, finishedAt: attempt.finishedAt?.toISOString() ?? null,
    answers, raguRagu, createdAt: attempt.createdAt.toISOString(), updatedAt: attempt.updatedAt.toISOString(),
  }, tryout: version });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ attemptId: string }> }) {
  const authResult = await requireActiveSession(request);
  if (!authResult.ok) return authResult.response;
  const { attemptId } = await params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Data jawaban tidak valid.' }, { status: 400 });
  const existing = await prisma.tryoutAttempt.findFirst({ where: { id: attemptId, userId: authResult.session.user.email, deletedAt: null } });
  if (!existing) return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
  if (!(await hasTryoutAccess(authResult.session.user.email, existing.tryoutId))) return NextResponse.json({ error: 'Masa akses paket berakhir atau belum aktif.' }, { status: 403 });
  const isFinish = body.finish === true || ['twkScore', 'tiuScore', 'tkpScore', 'totalScore'].some((key) => body[key] !== undefined);
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "tryoutAttempts" WHERE id = ${attemptId}::uuid FOR UPDATE`;
    const current = await tx.tryoutAttempt.findUniqueOrThrow({ where: { id: attemptId }, include: { answers: true } });
    // Late autosaves and retries cannot mutate a completed result.
    if (current.finishedAt) return { attempt: current };
    const version = readTryoutSnapshot(current.snapshot) ?? makeTryoutSnapshot(await tx.tryout.findUniqueOrThrow({ where: { id: current.tryoutId }, include: snapshotInclude }));
    const questions = version.questions;
    const answers = Object.fromEntries(current.answers.map((answer) => [answer.questionIndex, answer.selectedOption]));
    for (const field of ['answers', 'raguRaguFlags'] as const) {
      const values = body[field];
      if (values === undefined) continue;
      if (!values || typeof values !== 'object' || Array.isArray(values)) return { error: 'Format jawaban tidak valid.' };
      for (const [key, value] of Object.entries(values)) {
        const index = Number(key);
        if (!/^\d+$/.test(key) || !Number.isInteger(index) || index < 0 || index >= questions.length ||
          (field === 'answers' ? typeof value !== 'number' || !Number.isInteger(value) || value < -1 || value >= questions[index].options.length : typeof value !== 'boolean')) {
          return { error: 'Indeks soal atau pilihan jawaban tidak valid.' };
        }
      }
    }
    Object.assign(answers, body.answers ?? {});
    const scores = isFinish ? calculateScoring(questions, answers) : null;
    if (scores && (!Number.isSafeInteger(scores.total) || scores.total > 2147483647)) return { error: 'Total bobot soal melebihi batas penyimpanan skor.' };
    for (const [key, value] of Object.entries(body.answers ?? {})) {
      const questionIndex = Number(key), selectedOption = value as number;
      await tx.attemptAnswer.upsert({ where: { attemptId_questionIndex: { attemptId, questionIndex } }, update: { selectedOption }, create: { attemptId, questionIndex, selectedOption } });
    }
    for (const [key, value] of Object.entries(body.raguRaguFlags ?? {})) {
      const questionIndex = Number(key), raguRagu = value as boolean;
      await tx.attemptAnswer.upsert({ where: { attemptId_questionIndex: { attemptId, questionIndex } }, update: { raguRagu }, create: { attemptId, questionIndex, raguRagu } });
    }
    const timeLeftSeconds = body.timeLeftSeconds === undefined ? current.timeLeftSeconds : Math.max(0, Math.min(version.durationMin * 60, Math.trunc(Number(body.timeLeftSeconds) || 0)));
    const attempt = await tx.tryoutAttempt.update({ where: { id: attemptId }, data: {
      timeLeftSeconds,
      ...(scores ? { twkScore: scores.TWK, tiuScore: scores.TIU, tkpScore: scores.TKP, totalScore: scores.total, finishedAt: new Date() } : {}),
    } });
    return { attempt };
  });
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: 400 });
  const updated = result.attempt;
  return NextResponse.json({ success: true, attempt: { id: updated.id, totalScore: updated.totalScore, timeLeftSeconds: updated.timeLeftSeconds, finishedAt: updated.finishedAt?.toISOString() ?? null, updatedAt: updated.updatedAt.toISOString() } });
}
