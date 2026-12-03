import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { GET, PUT } from './route';

const db = vi.hoisted(() => ({
  auth: vi.fn(), access: vi.fn(), $transaction: vi.fn(), $queryRaw: vi.fn(),
  tryoutAttempt: { findFirst: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
  attemptAnswer: { upsert: vi.fn() }, tryout: { findUniqueOrThrow: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ default: db }));
vi.mock('@/lib/routeAuth', () => ({ requireActiveSession: db.auth }));
vi.mock('@/lib/packageAccessServer', () => ({ hasTryoutAccess: db.access }));
const date = new Date('2026-11-30T00:00:00Z');
function snapshot() {
  return { snapshotVersion: 1, id: 1, name: 'Frozen tryout', type: 'SKB', durationMin: 60, questions: [{
    id: 1, category: 'SKB', topicName: 'Frozen topic', question: 'Frozen question', correctAnswer: 0,
    questionImage: null, explanation: 'Frozen explanation', explanationImage: null, createdAt: '', updatedAt: '',
    options: Array.from({ length: 5 }, (_, i) => ({ id: i + 1, questionId: 1, optionIndex: i, optionText: String(i), optionImage: null, tkpValue: i === 0 ? 5 : 0 })),
  }] };
}
function attempt() { return { id: 'att-1', tryoutId: 1, userId: 'user@test.id', type: 'SKB', snapshot: snapshot(), answers: [{ questionIndex: 0, selectedOption: 0, raguRagu: true }], twkScore: 0, tiuScore: 0, tkpScore: 0, totalScore: 0, timeLeftSeconds: 120, finishedAt: null as Date | null, createdAt: date, updatedAt: date }; }
const context = { params: Promise.resolve({ attemptId: 'att-1' }) };
function request(body?: unknown) { return new NextRequest('http://localhost/api/tryout-attempts/att-1', body === undefined ? {} : { method: 'PUT', body: JSON.stringify(body) }); }
beforeEach(() => {
  vi.resetAllMocks();
  db.auth.mockResolvedValue({ ok: true, session: { user: { email: 'user@test.id' } } });
  db.access.mockResolvedValue(true);
  db.tryoutAttempt.findFirst.mockResolvedValue(attempt());
  db.tryoutAttempt.findUniqueOrThrow.mockResolvedValue(attempt());
  db.$transaction.mockImplementation((callback) => callback(db));
  db.tryoutAttempt.update.mockImplementation(async ({ data }) => ({ ...attempt(), ...data }));
});

describe('attempt snapshot reads and updates', () => {
  it('returns the frozen target without reading the current tryout settings', async () => {
    db.tryoutAttempt.findFirst.mockResolvedValue({ ...attempt(), snapshot: { ...snapshot(), passingGrade: { type: 'SKB', target: 350 } } });
    const body = await (await GET(request(), context)).json();
    expect(body.tryout.passingGrade).toEqual({ type: 'SKB', target: 350 });
    expect(db.tryout.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('does not apply a newly configured target to an old snapshot without one', async () => {
    const body = await (await GET(request(), context)).json();
    expect(body.tryout.passingGrade).toBeUndefined();
    expect(db.tryout.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('marks null-snapshot history unavailable instead of inheriting the current target', async () => {
    const question = snapshot().questions[0];
    db.tryoutAttempt.findFirst.mockResolvedValue({ ...attempt(), snapshot: null, finishedAt: date });
    db.tryout.findUniqueOrThrow.mockResolvedValue({
      id: 1, name: 'Current settings', type: 'SKB', passingGrade: { type: 'SKB', target: 350 },
      positionId: null, position: null, isTrial: false, sortOrder: 0, durationMin: 60,
      startDate: null, endDate: null, createdAt: date, updatedAt: date,
      tryoutQuestions: [{ optionWeights: [], question: { ...question, usages: ['SKB'], topicId: null, topic: null, createdAt: date, updatedAt: date } }],
    });
    const body = await (await GET(request(), context)).json();
    expect(body.tryout.passingGrade).toBeUndefined();
    expect(body.tryout.passingGradeUnavailable).toBe(true);
    expect(db.tryoutAttempt.update).not.toHaveBeenCalled();
  });

  it('exposes linked questions as the historical SKD weight source without inheriting current admin thresholds', async () => {
    const question = snapshot().questions[0];
    db.tryoutAttempt.findFirst.mockResolvedValue({ ...attempt(), type: 'SKD', snapshot: null, finishedAt: date, twkScore: 13, tiuScore: 16, tkpScore: 166, totalScore: 195 });
    db.tryout.findUniqueOrThrow.mockResolvedValue({
      id: 1, name: 'Current SKD', type: 'SKD', passingGrade: { type: 'SKD', preset: 'custom', twk: 99, tiu: 99, tkp: 200 },
      positionId: null, position: null, isTrial: false, sortOrder: 0, durationMin: 100,
      startDate: null, endDate: null, createdAt: date, updatedAt: date,
      tryoutQuestions: [{ optionWeights: [], question: { ...question, category: 'TWK', usages: ['SKD'], topicId: null, topic: null, createdAt: date, updatedAt: date, options: question.options.map((option, i) => ({ ...option, tkpValue: i === 0 ? 1 : 0 })) } }],
    });
    const body = await (await GET(request(), context)).json();
    expect(body.tryout.passingGrade).toBeUndefined();
    expect(body.tryout.passingGradeUnavailable).toBeUndefined();
    expect(body.tryout.passingGradeUsesCurrentQuestions).toBe(true);
    expect(body.tryout.questions[0].options[0].tkpValue).toBe(1);
    expect(body.attempt).toMatchObject({ twkScore: 13, tiuScore: 16, tkpScore: 166, totalScore: 195 });
    expect(db.tryoutAttempt.update).not.toHaveBeenCalled();
  });
  it('serves frozen questions and topic names alongside answer and flag maps', async () => {
    const response = await GET(request(), context); const body = await response.json();
    expect(body.tryout.questions[0]).toMatchObject({ question: 'Frozen question', topicName: 'Frozen topic' });
    expect(body.attempt.answers).toEqual({ 0: 0 }); expect(body.attempt.raguRagu).toEqual({ 0: true });
    expect(body.attempt.finishedAt).toBeNull(); expect(body.attempt.timeLeftSeconds).toBe(120);
    expect(db.tryout.findUniqueOrThrow).not.toHaveBeenCalled();
  });
  it('computes a final score from the snapshot, ignoring client scores', async () => {
    const response = await PUT(request({ answers: { 0: 0 }, totalScore: 99999, twkScore: 99999 }), context);
    expect(response.status).toBe(200);
    expect(db.tryoutAttempt.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ totalScore: 5, twkScore: 0, tiuScore: 0, tkpScore: 0, finishedAt: expect.any(Date) }) }));
  });
  it('uses saved answers when finish omits the answer map', async () => {
    expect((await PUT(request({ finish: true }), context)).status).toBe(200);
    expect((await PUT(request({ finish: true }), context)).status).toBe(200);
    expect(db.tryoutAttempt.update.mock.calls[0][0].data.totalScore).toBe(5);
  });
  it('keeps autosave separate from finish and persists the saved timer', async () => {
    await PUT(request({ answers: { 0: 2 }, timeLeftSeconds: 90 }), context);
    expect(db.tryoutAttempt.update.mock.calls[0][0].data).toEqual({ timeLeftSeconds: 90 });
    expect(db.attemptAnswer.upsert.mock.calls[0][0].update).toEqual({ selectedOption: 2 });
  });
  it('writes flags without changing the selected answer, preserving omitted flags', async () => {
    await PUT(request({ raguRaguFlags: { 0: false } }), context);
    expect(db.attemptAnswer.upsert.mock.calls[0][0].update).toEqual({ raguRagu: false });
    expect(db.tryoutAttempt.update.mock.calls[0][0].data).toEqual({ timeLeftSeconds: 120 });
  });
  it('writes answers and flags in the same transaction', async () => {
    await PUT(request({ answers: { 0: 3 }, raguRaguFlags: { 0: true } }), context);
    expect(db.attemptAnswer.upsert).toHaveBeenCalledTimes(2);
    expect(db.attemptAnswer.upsert.mock.calls[0][0].update).toEqual({ selectedOption: 3 });
    expect(db.attemptAnswer.upsert.mock.calls[1][0].update).toEqual({ raguRagu: true });
  });
  it('ignores late autosaves and duplicate submissions after finish', async () => {
    db.tryoutAttempt.findUniqueOrThrow.mockResolvedValue({ ...attempt(), finishedAt: date, totalScore: 5 });
    const response = await PUT(request({ totalScore: 999, answers: { 0: 1 }, raguRaguFlags: { 0: false } }), context);
    expect((await response.json()).attempt.totalScore).toBe(5);
    expect(db.tryoutAttempt.update).not.toHaveBeenCalled(); expect(db.attemptAnswer.upsert).not.toHaveBeenCalled();
  });
  it.each([{ answers: { 1: 0 } }, { answers: { 0: 5 } }, { answers: { 0: 1.5 } }, { raguRaguFlags: { 0: 'true' } }])('rejects out-of-range or malformed answers before writes: %j', async (body) => {
    expect((await PUT(request(body), context)).status).toBe(400);
    expect(db.attemptAnswer.upsert).not.toHaveBeenCalled();
  });
  it('returns finishedAt as ISO without recalculating stored scores', async () => {
    db.tryoutAttempt.findFirst.mockResolvedValue({ ...attempt(), finishedAt: date, totalScore: 17 });
    const body = await (await GET(request(), context)).json();
    expect(body.attempt.finishedAt).toBe(date.toISOString()); expect(body.attempt.totalScore).toBe(17);
  });
  it('preserves ownership, active access, and stale-session guards', async () => {
    db.tryoutAttempt.findFirst.mockResolvedValue(null);
    expect((await GET(request(), context)).status).toBe(404);
    db.tryoutAttempt.findFirst.mockResolvedValue(attempt()); db.access.mockResolvedValue(false);
    expect((await PUT(request({ finish: true }), context)).status).toBe(403);
    db.auth.mockResolvedValue({ ok: false, response: NextResponse.json({ error: 'stale' }, { status: 401 }) });
    expect((await GET(request(), context)).status).toBe(401);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
