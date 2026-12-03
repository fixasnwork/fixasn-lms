import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { PUT } from './route';

const db = vi.hoisted(() => ({
  guard: vi.fn(), transaction: vi.fn(), lock: vi.fn(), target: vi.fn(), links: vi.fn(), update: vi.fn(),
}));
vi.mock('@/lib/adminAuth', () => ({ requireAdmin: db.guard }));
vi.mock('@/lib/prisma', () => ({ default: { $transaction: db.transaction } }));
const context = { params: Promise.resolve({ tryoutId: '7' }) };
const request = (questionIds: unknown) => new NextRequest('http://localhost/api/tryouts/7/questions/reorder', { method: 'PUT', body: JSON.stringify({ questionIds }) });

describe('PUT tryout question order', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.guard.mockResolvedValue(null);
    db.lock.mockResolvedValue([{ id: 7 }]);
    db.target.mockResolvedValue({ id: 7 });
    db.links.mockResolvedValue([{ questionId: 1 }, { questionId: 2 }, { questionId: 3 }]);
    db.update.mockResolvedValue({});
    db.transaction.mockImplementation((callback) => callback({ $queryRaw: db.lock, tryout: { findFirst: db.target }, tryoutQuestion: { findMany: db.links, update: db.update } }));
  });

  it('requires admin access before reading or writing', async () => {
    db.guard.mockResolvedValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }));
    expect((await PUT(request([1, 2, 3]), context)).status).toBe(403);
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it.each([[1, 1, 2], [0, 2, 3], ['1', 2, 3], null].map((ids) => ({ ids })))('rejects malformed orders: $ids', async ({ ids }) => {
    expect((await PUT(request(ids), context)).status).toBe(400);
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it('saves a complete permutation while holding the parent lock', async () => {
    expect((await PUT(request([3, 1, 2]), context)).status).toBe(200);
    expect(db.lock).toHaveBeenCalledOnce();
    expect(db.lock.mock.invocationCallOrder[0]).toBeLessThan(db.links.mock.invocationCallOrder[0]);
    expect(db.update.mock.calls.map(([args]) => args)).toEqual([3, 1, 2].map((questionId, index) => ({ where: { tryoutId_questionId: { tryoutId: 7, questionId } }, data: { sortOrder: index + 1 } })));
  });

  it.each([[1, 2], [1, 2, 4], [1, 2, 3, 4]].map((ids) => ({ ids })))('rejects stale or foreign memberships without any writes: $ids', async ({ ids }) => {
    expect((await PUT(request(ids), context)).status).toBe(409);
    expect(db.update).not.toHaveBeenCalled();
  });

  it('rejects a deleted tryout', async () => {
    db.target.mockResolvedValue(null);
    expect((await PUT(request([1, 2, 3]), context)).status).toBe(404);
    expect(db.update).not.toHaveBeenCalled();
  });

  it('returns an error if the transaction fails', async () => {
    db.transaction.mockRejectedValue(new Error('Transaction failed'));
    expect((await PUT(request([1, 2, 3]), context)).status).toBe(500);
  });
});
