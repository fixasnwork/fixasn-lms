import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { POST } from './route';

const db = vi.hoisted(() => ({
  auth: vi.fn(), $transaction: vi.fn(), $queryRaw: vi.fn(),
  tryout: { findUniqueOrThrow: vi.fn() },
  question: { findMany: vi.fn() },
  tryoutQuestion: { findMany: vi.fn(), createMany: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ default: db }));
vi.mock('@/lib/adminAuth', () => ({ requireAdmin: db.auth }));
const context = { params: Promise.resolve({ tryoutId: '5' }) };
function question(id: number) { return { id, category: 'TWK', usages: ['SKD'], question: 'Question', correctAnswer: 0, options: Array.from({ length: 5 }, (_, optionIndex) => ({ optionIndex, optionText: String(optionIndex), tkpValue: null })) }; }
function request(questionIds: unknown) {
  return new NextRequest('http://localhost/api/tryouts/5/questions/attach', {
    method: 'POST', body: JSON.stringify({ questionIds }),
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  db.auth.mockResolvedValue(null);
  db.tryout.findUniqueOrThrow.mockResolvedValue({ type: "SKD" });
  db.$queryRaw.mockResolvedValue([{ id: 5 }]);
  db.question.findMany.mockResolvedValue([question(1), question(2), question(3)]);
  db.tryoutQuestion.findMany.mockResolvedValue([{ questionId: 1, sortOrder: 8 }]);
  db.tryoutQuestion.createMany.mockResolvedValue({ count: 2 });
  db.$transaction.mockImplementation((callback) => callback(db));
});
describe('attach bank questions', () => {
  it('requires admin access before reading or writing', async () => {
    db.auth.mockResolvedValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }));
    expect((await POST(request([1]), context)).status).toBe(403);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it.each([[], [0], [-1], ['1'], [1.5], [2147483648], null, Array(201).fill(1)])('rejects invalid selection %j', async (ids) => {
    expect((await POST(request(ids), context)).status).toBe(400);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it('appends existing questions in selection order, deduplicating IDs and preserving existing links', async () => {
    const response = await POST(request([3, 1, 2, 3]), context);
    expect(await response.json()).toEqual({ success: true, addedCount: 2 });
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
    expect(db.$queryRaw).toHaveBeenCalledTimes(2);
    expect(db.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(db.question.findMany.mock.invocationCallOrder[0]);
    expect(db.question.findMany).toHaveBeenCalledWith({ where: { id: { in: [3, 1, 2] }, deletedAt: null }, include: { options: { orderBy: { optionIndex: 'asc' } } } });
    expect(db.tryoutQuestion.createMany).toHaveBeenCalledWith({ data: [
      { tryoutId: 5, questionId: 3, sortOrder: 9, optionWeights: [1, 0, 0, 0, 0] },
      { tryoutId: 5, questionId: 2, sortOrder: 10, optionWeights: [1, 0, 0, 0, 0] },
    ], skipDuplicates: true });
  });
  it('rejects the whole batch if a selected question was deleted or is missing', async () => {
    db.question.findMany.mockResolvedValue([question(1)]);
    expect((await POST(request([1, 2]), context)).status).toBe(409);
    expect(db.tryoutQuestion.createMany).not.toHaveBeenCalled();
  });
  it('does not add duplicates when the request is repeated', async () => {
    db.question.findMany.mockResolvedValue([question(1)]);
    expect(await (await POST(request([1]), context)).json()).toEqual({ success: true, addedCount: 0 });
    expect(db.tryoutQuestion.createMany).not.toHaveBeenCalled();
  });
  it('rejects deleted or missing tryouts', async () => {
    db.$queryRaw.mockResolvedValue([]);
    expect((await POST(request([1]), context)).status).toBe(404);
    expect(db.question.findMany).not.toHaveBeenCalled();
  });
  it('initializes reused SKD questions with SKB weights on their new links', async () => {
    db.tryout.findUniqueOrThrow.mockResolvedValue({ type: 'SKB' });
    await POST(request([1, 2, 3]), context);
    expect(db.tryoutQuestion.createMany.mock.calls[0][0].data[0].optionWeights).toEqual([5, 0, 0, 0, 0]);
  });
  it('requires a key before reusing TKP questions in SKB', async () => {
    db.tryout.findUniqueOrThrow.mockResolvedValue({ type: 'SKB' });
    db.question.findMany.mockResolvedValue([{ ...question(1), category: 'TKP', correctAnswer: null }]);
    expect((await POST(request([1]), context)).status).toBe(400);
    expect(db.tryoutQuestion.createMany).not.toHaveBeenCalled();
  });
});
