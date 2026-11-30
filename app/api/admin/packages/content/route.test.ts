import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';
import { GET } from './route';

const { guard, findMany } = vi.hoisted(() => ({ guard: vi.fn(), findMany: vi.fn() }));
vi.mock('@/lib/adminAuth', () => ({ requireAdmin: guard }));
vi.mock('@/lib/prisma', () => ({ default: { package: { findMany } } }));

describe('GET /api/admin/packages/content', () => {
  beforeEach(() => { vi.resetAllMocks(); guard.mockResolvedValue(null); });

  it('rejects non-admin access before querying packages', async () => {
    guard.mockResolvedValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }));
    expect((await GET()).status).toBe(403);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('returns content classifications using only undeleted packages and tryouts', async () => {
    findMany.mockResolvedValue([
      { id: 1, packageTryouts: [
        { tryout: { type: 'SKD', positionId: null, position: null } },
        { tryout: { type: 'SKB', positionId: 4, position: { name: 'Perawat' } } },
      ] },
      { id: 2, packageTryouts: [] },
    ]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ contents: {
      '1': { types: ['SKD', 'SKB'], positions: [{ id: 4, name: 'Perawat' }], hasUnassignedPosition: false },
      '2': { types: [], positions: [], hasUnassignedPosition: false },
    } });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { deletedAt: null },
      select: expect.objectContaining({ packageTryouts: expect.objectContaining({ where: { tryout: { deletedAt: null } } }) }),
    }));
  });

  it('returns a retryable error when content cannot be read', async () => {
    findMany.mockRejectedValue(new Error('Database unavailable'));
    expect((await GET()).status).toBe(500);
  });
});
