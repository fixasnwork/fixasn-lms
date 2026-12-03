import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { GET } from './route';

const db = vi.hoisted(() => ({ auth: vi.fn(), package: { findFirst: vi.fn() }, payment: { findFirst: vi.fn() }, userPurchase: { findFirst: vi.fn() } }));
vi.mock('@/lib/prisma', () => ({ default: db }));
vi.mock('@/lib/routeAuth', () => ({ requireActiveSession: db.auth }));
const request = () => new NextRequest('http://localhost/api/packages/7/groups');
const context = { params: Promise.resolve({ packageId: '7' }) };
const pkg = { id: 7, isTrial: false, startDate: new Date('2020-01-01'), endDate: new Date('2021-01-01'), telegramGroupUrl: 'https://t.me/+private', whatsappGroupUrl: 'https://chat.whatsapp.com/Private' };
beforeEach(() => {
  vi.resetAllMocks();
  db.auth.mockResolvedValue({ ok: true, session: { user: { email: 'member@test.id', role: 'user' } } });
  db.package.findFirst.mockResolvedValue(pkg);
  db.payment.findFirst.mockResolvedValue(null);
  db.userPurchase.findFirst.mockResolvedValue(null);
});

describe('private package group links', () => {
  it('preserves the active-session guard and never reads links after an auth rejection', async () => {
    db.auth.mockResolvedValue({ ok: false, response: NextResponse.json({ error: 'stale' }, { status: 401 }) });
    expect((await GET(request(), context)).status).toBe(401);
    expect(db.package.findFirst).not.toHaveBeenCalled();
  });
  it('does not disclose group links to a user without active access', async () => {
    const response = await GET(request(), context);
    expect(await response.json()).toEqual({ hasAccess: false, telegramGroupUrl: null, whatsappGroupUrl: null });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(db.payment.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: 'member@test.id', packageId: 7, status: 'verified', deletedAt: null, OR: [{ accessExpiresAt: null }, { accessExpiresAt: { gt: expect.any(Date) } }] }) }));
    expect(db.userPurchase.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'member@test.id', packageId: 7, paymentId: null, deletedAt: null } }));
  });
  it('allows active verified purchases even after the sales period ends', async () => {
    db.payment.findFirst.mockResolvedValue({ id: 'payment' });
    expect(await (await GET(request(), context)).json()).toEqual({ hasAccess: true, telegramGroupUrl: pkg.telegramGroupUrl, whatsappGroupUrl: pkg.whatsappGroupUrl });
  });
  it('allows direct enrollment grants without relying on a pending payment', async () => {
    db.userPurchase.findFirst.mockResolvedValue({ id: 'enrolled' });
    expect((await (await GET(request(), context)).json()).hasAccess).toBe(true);
  });
  it('allows logged-in participants to access active trial groups', async () => {
    db.package.findFirst.mockResolvedValue({ ...pkg, isTrial: true, endDate: null });
    expect((await (await GET(request(), context)).json()).hasAccess).toBe(true);
    expect(db.payment.findFirst).not.toHaveBeenCalled();
  });
  it('allows admins to edit group links without purchasing the package', async () => {
    db.auth.mockResolvedValue({ ok: true, session: { user: { email: 'admin@test.id', role: 'admin' } } });
    expect((await (await GET(request(), context)).json()).telegramGroupUrl).toBe(pkg.telegramGroupUrl);
  });
  it('rejects deleted or missing packages', async () => {
    db.package.findFirst.mockResolvedValue(null);
    expect((await GET(request(), context)).status).toBe(404);
    expect(db.package.findFirst).toHaveBeenCalledWith({ where: { id: 7, deletedAt: null } });
  });
});
