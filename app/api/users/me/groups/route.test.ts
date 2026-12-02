import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { GET } from './route';

const db = vi.hoisted(() => ({ auth: vi.fn(), package: { findMany: vi.fn() } }));
vi.mock('@/lib/prisma', () => ({ default: db }));
vi.mock('@/lib/routeAuth', () => ({ requireActiveSession: db.auth }));
const request = () => new NextRequest('http://localhost/api/users/me/groups');
beforeEach(() => {
  vi.resetAllMocks();
  db.auth.mockResolvedValue({ ok: true, session: { user: { email: 'member@test.id', role: 'user' } } });
  db.package.findMany.mockResolvedValue([{ id: 7, name: 'Paket SKD', telegramGroupUrl: 'https://t.me/+private', whatsappGroupUrl: null }]);
});

describe('current user group menu', () => {
  it('checks active sessions before reading any package groups', async () => {
    db.auth.mockResolvedValue({ ok: false, response: NextResponse.json({ error: 'stale' }, { status: 401 }) });
    expect((await GET(request())).status).toBe(401);
    expect(db.package.findMany).not.toHaveBeenCalled();
  });

  it('filters payments and enrollments by the viewer and preserves sales-independent paid access', async () => {
    const response = await GET(request());
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const query = db.package.findMany.mock.calls[0][0];
    expect(query.where.deletedAt).toBeNull();
    expect(query.where).not.toHaveProperty('startDate');
    expect(query.where.AND[1].OR).toEqual([
      { payments: { some: { status: 'verified', deletedAt: null, userId: 'member@test.id', OR: [{ accessExpiresAt: null }, { accessExpiresAt: { gt: expect.any(Date) } }] } } },
      { purchases: { some: { userId: 'member@test.id', paymentId: null, deletedAt: null } } },
      { isTrial: true, deletedAt: null, startDate: { lte: expect.any(Date) }, OR: [{ endDate: null }, { endDate: { gt: expect.any(Date) } }] },
    ]);
    expect(query.select).toEqual({ id: true, name: true, telegramGroupUrl: true, whatsappGroupUrl: true });
    expect((await response.json()).groups).toHaveLength(1);
  });

  it('returns an empty list for users without eligible groups', async () => {
    db.package.findMany.mockResolvedValue([]);
    expect(await (await GET(request())).json()).toEqual({ groups: [] });
  });
});
