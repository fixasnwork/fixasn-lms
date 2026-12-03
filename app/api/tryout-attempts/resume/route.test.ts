import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { POST } from './route';
const db = vi.hoisted(() => ({ auth: vi.fn(), access: vi.fn(), $transaction: vi.fn(), $queryRaw: vi.fn(), tryout: { findUniqueOrThrow: vi.fn() }, tryoutAttempt: { findFirst: vi.fn(), create: vi.fn() } }));
vi.mock('@/lib/prisma', () => ({ default: db }));
vi.mock('@/lib/routeAuth', () => ({ requireActiveSession: db.auth }));
vi.mock('@/lib/packageAccessServer', () => ({ hasTryoutAccess: db.access }));
const contextDate = new Date('2026-11-30T00:00:00Z');
function source() { return {
  id: 1, name: 'SKB 1', type: 'SKB', positionId: 1, position: { name: 'Pranata Komputer' }, durationMin: 90, sortOrder: 0, isTrial: false,
  startDate: new Date('2020-01-01'), endDate: new Date('2999-01-01'), createdAt: contextDate, updatedAt: contextDate,
  tryoutQuestions: [{ optionWeights: [], question: {
    id: 1, category: 'TWK', usages: ['SKD'], topicId: null, topic: null, question: 'Question', questionImage: null, correctAnswer: 0, explanation: 'Explanation', explanationImage: null, createdAt: contextDate, updatedAt: contextDate,
    options: Array.from({ length: 5 }, (_, i) => ({ id: i + 1, questionId: 1, optionIndex: i, optionText: String(i), optionImage: null, tkpValue: null })),
  } }],
}; }
const request = () => new NextRequest('http://localhost/api/tryout-attempts/resume', { method: 'POST', body: JSON.stringify({ tryoutId: 1 }) });
beforeEach(() => {
  vi.resetAllMocks(); db.auth.mockResolvedValue({ ok: true, session: { user: { email: 'user@test.id', name: 'User' } } }); db.access.mockResolvedValue(true);
  db.$queryRaw.mockResolvedValue([{ id: 1 }]); db.$transaction.mockImplementation((callback) => callback(db));
  db.tryout.findUniqueOrThrow.mockResolvedValue(source()); db.tryoutAttempt.findFirst.mockResolvedValue(null);
  db.tryoutAttempt.create.mockResolvedValue({ id: 'new-attempt', timeLeftSeconds: null });
});
describe('create or resume snapshot attempts', () => {
  it.each(['SKD', 'SKB'])('snapshots all new %s attempts with frozen content, weights, duration and job metadata', async (type) => {
    db.tryout.findUniqueOrThrow.mockResolvedValue({ ...source(), type });
    expect((await POST(request())).status).toBe(200);
    const data = db.tryoutAttempt.create.mock.calls[0][0].data;
    expect(data.type).toBe(type); expect(data.snapshot).toMatchObject({ snapshotVersion: 1, name: 'SKB 1', durationMin: 90, positionName: 'Pranata Komputer' });
    expect(data.snapshot.questions[0].options[0].tkpValue).toBe(type === 'SKB' ? 5 : 1);
  });
  it('resumes the same unfinished attempt and timer without replacing its snapshot', async () => {
    db.tryoutAttempt.findFirst.mockResolvedValue({ id: 'existing', finishedAt: null, timeLeftSeconds: 50, snapshot: { snapshotVersion: 1, questions: [] } });
    const data = await (await POST(request())).json();
    expect(data.attempt).toMatchObject({ id: 'existing', isNew: false, timeLeftSeconds: 50 }); expect(db.tryoutAttempt.create).not.toHaveBeenCalled();
  });
  it('creates a retry after a zero-score finished attempt', async () => {
    db.tryoutAttempt.findFirst.mockResolvedValue({ id: 'old', finishedAt: contextDate, totalScore: 0 });
    expect((await POST(request())).status).toBe(200); expect(db.tryoutAttempt.create).toHaveBeenCalledOnce();
  });
  it.each([true, false])('rejects empty new tryouts, including trials (%s)', async (isTrial) => {
    db.tryout.findUniqueOrThrow.mockResolvedValue({ ...source(), isTrial, tryoutQuestions: [] });
    const response = await POST(request()); expect(response.status).toBe(409); expect((await response.json()).reason).toBe('no_questions'); expect(db.tryoutAttempt.create).not.toHaveBeenCalled();
  });
  it('can resume a frozen attempt after the current tryout questions are unlinked', async () => {
    db.tryout.findUniqueOrThrow.mockResolvedValue({ ...source(), tryoutQuestions: [] });
    db.tryoutAttempt.findFirst.mockResolvedValue({ id: 'frozen', finishedAt: null, timeLeftSeconds: 60, snapshot: { snapshotVersion: 1, questions: [{ id: 1 }] } });
    expect((await POST(request())).status).toBe(200);
  });
  it.each([{ startDate: null }, { startDate: new Date('2999-01-01') }, { endDate: new Date('2020-01-02') }])('rejects new attempts outside the tryout schedule: %j', async (schedule) => {
    db.tryout.findUniqueOrThrow.mockResolvedValue({ ...source(), ...schedule });
    const response = await POST(request()); expect(response.status).toBe(403); expect((await response.json()).reason).toBe('out_of_window');
  });
  it('allows an open-ended tryout, regardless of package sales dates when access is valid', async () => {
    db.tryout.findUniqueOrThrow.mockResolvedValue({ ...source(), endDate: null, packageTryouts: [{ package: { endDate: new Date('2020-01-01') } }] });
    expect((await POST(request())).status).toBe(200);
  });
  it('allows schedule-independent resume but still requires active package access', async () => {
    db.tryout.findUniqueOrThrow.mockResolvedValue({ ...source(), endDate: new Date('2020-01-01') });
    db.tryoutAttempt.findFirst.mockResolvedValue({ id: 'existing', finishedAt: null, timeLeftSeconds: 50 });
    expect((await POST(request())).status).toBe(200);
    db.access.mockResolvedValue(false); expect((await POST(request())).status).toBe(403);
  });
  it('rejects deleted tryouts, malformed ids and stale sessions', async () => {
    db.$queryRaw.mockResolvedValue([]); expect((await POST(request())).status).toBe(404);
    const invalid = new NextRequest('http://localhost/api/tryout-attempts/resume', { method: 'POST', body: JSON.stringify({ tryoutId: 'invalid' }) });
    expect((await POST(invalid)).status).toBe(400);
    db.auth.mockResolvedValue({ ok: false, response: NextResponse.json({ error: 'stale' }, { status: 401 }) });
    expect((await POST(request())).status).toBe(401);
  });
});
