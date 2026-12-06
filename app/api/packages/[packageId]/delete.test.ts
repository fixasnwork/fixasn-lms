import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { DELETE } from './route';

const db = vi.hoisted(() => ({
  auth: vi.fn(), $transaction: vi.fn(),
  package: { findFirst: vi.fn(), update: vi.fn() },
  packageTryout: { deleteMany: vi.fn() },
  payment: { count: vi.fn(), deleteMany: vi.fn(), updateMany: vi.fn() },
  userPurchase: { count: vi.fn(), deleteMany: vi.fn(), updateMany: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ default: db }));
vi.mock('@/lib/adminAuth', () => ({ requireAdmin: db.auth }));
const request = new NextRequest('http://localhost/api/packages/7', { method: 'DELETE' });
const context = { params: Promise.resolve({ packageId: '7' }) };

beforeEach(() => {
  vi.resetAllMocks();
  db.auth.mockResolvedValue(null);
  db.package.findFirst.mockResolvedValue({ id: 7, deletedAt: null });
  db.package.update.mockResolvedValue({ id: 7 });
  db.packageTryout.deleteMany.mockResolvedValue({ count: 2 });
  db.payment.count.mockResolvedValue(3);
  db.userPurchase.count.mockResolvedValue(2);
  db.$transaction.mockImplementation((queries) => Promise.all(queries));
});

describe('package deletion', () => {
  it('allows deleting purchased packages while retaining payments and purchases', async () => {
    expect((await DELETE(request, context)).status).toBe(200);
    expect(db.package.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { deletedAt: expect.any(Date) } });
    expect(db.packageTryout.deleteMany).toHaveBeenCalledWith({ where: { packageId: 7 } });
    expect(db.$transaction).toHaveBeenCalledWith([expect.any(Promise), expect.any(Promise)]);
    for (const history of [db.payment, db.userPurchase]) {
      expect(history.count).not.toHaveBeenCalled();
      expect(history.deleteMany).not.toHaveBeenCalled();
      expect(history.updateMany).not.toHaveBeenCalled();
    }
  });

  it('requires admin access before any database operation', async () => {
    db.auth.mockResolvedValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }));
    expect((await DELETE(request, context)).status).toBe(403);
    expect(db.package.findFirst).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('returns success without more mutations for an already deleted package', async () => {
    db.package.findFirst.mockResolvedValue(null);
    const response = await DELETE(request, context);
    expect(await response.json()).toEqual({ success: true, alreadyDeleted: true });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.package.update).not.toHaveBeenCalled();
  });

  it('reports transaction failure instead of claiming the package was deleted', async () => {
    db.$transaction.mockRejectedValueOnce(new Error('transaction failed'));
    expect((await DELETE(request, context)).status).toBe(500);
  });
});
