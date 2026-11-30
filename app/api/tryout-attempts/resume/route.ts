import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireActiveSession } from '@/lib/routeAuth';
import { isAvailable } from '@/lib/availability';
import { hasTryoutAccess } from '@/lib/packageAccessServer';
import { lockSnapshotQuestions, makeTryoutSnapshot, readTryoutSnapshot, snapshotInclude, snapshotJson, snapshotScoreError } from '@/lib/tryoutSnapshot';

export async function POST(request: NextRequest) {
  const auth = await requireActiveSession(request);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => null);
  const tryoutId = Number(body?.tryoutId);
  if (!Number.isInteger(tryoutId) || tryoutId <= 0 || tryoutId > 2147483647) return NextResponse.json({ error: 'tryoutId is required' }, { status: 400 });
  if (!(await hasTryoutAccess(auth.session.user.email, tryoutId))) return NextResponse.json({ error: 'Akses paket belum aktif atau sudah berakhir.' }, { status: 403 });
  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw`SELECT id FROM tryouts WHERE id = ${tryoutId} AND "deletedAt" IS NULL FOR UPDATE`;
    if (!Array.isArray(rows) || !rows.length) return { error: 'Tryout not found', status: 404 };
    await lockSnapshotQuestions(tx, tryoutId);
    const source = await tx.tryout.findUniqueOrThrow({ where: { id: tryoutId }, include: snapshotInclude });
    const latest = await tx.tryoutAttempt.findFirst({ where: { userId: auth.session.user.email, tryoutId, deletedAt: null }, orderBy: { createdAt: 'desc' } });
    if (latest && !latest.finishedAt) {
      if (!readTryoutSnapshot(latest.snapshot) && !source.tryoutQuestions.length) return { error: 'Soal tryout belum tersedia.', status: 409, reason: 'no_questions' };
      return { attempt: latest, isNew: false };
    }
    if (!source.tryoutQuestions.length) return { error: 'Soal tryout belum tersedia.', status: 409, reason: 'no_questions' };
    if (!isAvailable(source)) return { error: 'tryout_unavailable', status: 403, reason: 'out_of_window' };
    const snapshot = makeTryoutSnapshot(source);
    const scoreError = snapshotScoreError(snapshot);
    if (scoreError) return { error: scoreError, status: 409 };
    const attempt = await tx.tryoutAttempt.create({ data: {
      userId: auth.session.user.email, userName: auth.session.user.name || auth.session.user.email,
      tryoutId, type: source.type, snapshot: snapshotJson(snapshot),
      snapshotQuestionCount: snapshot.questions.length, snapshotDurationMin: snapshot.durationMin,
    } });
    return { attempt, isNew: true };
  });
  if ('error' in result) return NextResponse.json({ error: result.error, reason: result.reason, retryable: result.reason === 'out_of_window' }, { status: result.status });
  return NextResponse.json({ success: true, attempt: { id: result.attempt.id, tryoutId, isNew: result.isNew, timeLeftSeconds: result.attempt.timeLeftSeconds } });
}
