import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { GET } from './route';

const db = vi.hoisted(() => ({ auth: vi.fn(), $transaction: vi.fn(), question: { findMany: vi.fn(), count: vi.fn() } }));
vi.mock('@/lib/prisma', () => ({ default: db }));
vi.mock('@/lib/adminAuth', () => ({ requireAdmin: db.auth }));
const request = (query = '') => new NextRequest(`http://localhost/api/admin/questions?${query}`);

beforeEach(() => {
  vi.resetAllMocks();
  db.auth.mockResolvedValue(null);
  db.question.findMany.mockResolvedValue([]);
  db.question.count.mockResolvedValue(24);
  db.$transaction.mockImplementation((queries) => Promise.all(queries));
});

describe('global question catalog', () => {
  it('preserves SKB classification and returns an empty catalog when no active questions remain', async () => {
    db.question.findMany.mockResolvedValueOnce([{
      id: 8, category: 'SKB', usages: ['SKB'], question: 'Kompetensi bidang',
      positions: [], topic: null, options: [], tryoutQuestions: [],
    }]);
    db.question.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    const before = await (await GET(request())).json();
    expect(before.questions[0]).toMatchObject({ id: 8, category: 'SKB', usages: ['SKB'] });

    const after = await (await GET(request())).json();
    expect(after).toEqual({ questions: [], total: 0, page: 1, pageSize: 20 });
    expect(db.question.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: { deletedAt: null } }));
  });

  it('requires admin access before reading any questions', async () => {
    db.auth.mockResolvedValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }));
    expect((await GET(request())).status).toBe(403);
    expect(db.question.findMany).not.toHaveBeenCalled();
  });

  it('lists questions globally without excluding questions already linked to a tryout', async () => {
    const response = await GET(request('page=2'));
    expect(await response.json()).toEqual({ questions: [], total: 24, page: 2, pageSize: 20 });
    expect(db.question.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 20, take: 20, orderBy: { id: 'desc' }, where: { deletedAt: null },
    }));
  });

  it('combines classification, search, labels and usage filters in the database query', async () => {
    await GET(request('category=SKB&usage=SKB&position=2&topic=3&used=yes&search=Dokter'));
    expect(db.question.findMany.mock.calls[0][0].where).toEqual({
      deletedAt: null, category: 'SKB', usages: { has: 'SKB' }, positions: { some: { positionId: 2 } }, topicId: 3,
      tryoutQuestions: { some: { tryout: { deletedAt: null } } }, question: { contains: 'Dokter', mode: 'insensitive' },
    });
  });

  it('supports unused questions and missing labels', async () => {
    await GET(request('used=no&position=unassigned&topic=unassigned'));
    expect(db.question.findMany.mock.calls[0][0].where).toEqual({ deletedAt: null, tryoutQuestions: { none: { tryout: { deletedAt: null } } }, positions: { none: {} }, topicId: null });
  });

  it('includes options and archived tryout metadata without treating archived links as active usage', async () => {
    db.question.findMany.mockResolvedValue([{ id: 8, question: 'Teks', positions: [{ positionId: 2 }], topic: { name: 'Kompetensi' }, options: [{ optionIndex: 0, tkpValue: 7 }], tryoutQuestions: [{ tryout: { id: 9, name: 'Arsip', type: 'SKB', deletedAt: '2026-12-01' } }] }]);
    const data = await (await GET(request())).json();
    expect(data.questions[0]).toMatchObject({ id: 8, positionIds: [2], topicName: 'Kompetensi', options: [{ tkpValue: 7 }], linkedTryouts: [{ id: 9, deletedAt: '2026-12-01' }] });
    expect(data.questions[0]).not.toHaveProperty('tryoutQuestions');
  });

  it.each(['page=0', 'page=1.5', 'category=OTHER', 'usage=OTHER', 'used=maybe', 'position=0', 'topic=nope', `search=${'x'.repeat(201)}`])('rejects invalid filters: %s', async (query) => {
    expect((await GET(request(query))).status).toBe(400);
    expect(db.question.findMany).not.toHaveBeenCalled();
  });
});
