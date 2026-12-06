import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { GET, POST, PUT, DELETE } from './route';

const db = vi.hoisted(() => ({
  auth: vi.fn(), $transaction: vi.fn(), $queryRaw: vi.fn(),
  question: { findMany: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn() },
  questionOption: { deleteMany: vi.fn(), createMany: vi.fn() },
  tryoutQuestion: { deleteMany: vi.fn(), update: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ default: db }));
vi.mock('@/lib/adminAuth', () => ({ requireAdmin: db.auth }));
vi.mock('@/lib/questionAdmin', () => ({ validateQuestionPositions: vi.fn().mockResolvedValue(null), questionPositionCreate: () => ({ create: [] }) }));
vi.mock('@/lib/questionTopics', () => ({ validateQuestionTopic: vi.fn().mockResolvedValue(null) }));

const input = {
  category: 'TWK', usages: ['SKD'], question: 'Pertanyaan baru', correctAnswer: 1,
  options: Array.from({ length: 5 }, (_, index) => ({ optionIndex: index, optionText: `Opsi ${index}`, tkpValue: index === 1 ? 9 : 0 })),
};
const request = (body: unknown, method = 'PUT') => new NextRequest('http://localhost/api/questions', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const deletion = () => new NextRequest('http://localhost/api/questions?id=8', { method: 'DELETE' });

beforeEach(() => {
  vi.clearAllMocks();
  db.auth.mockResolvedValue(null);
  db.$transaction.mockImplementation((callback) => callback(db));
  db.question.findUnique.mockResolvedValue({ id: 8, category: 'TWK', correctAnswer: 0, options: input.options.map((option, index) => ({ ...option, tkpValue: index === 0 ? 3 : 0 })), tryoutQuestions: [] });
  db.question.findUniqueOrThrow.mockResolvedValue({ id: 8, positions: [], options: input.options });
  db.question.create.mockResolvedValue({ id: 8 });
  db.question.update.mockResolvedValue({ id: 8 });
  db.$queryRaw.mockResolvedValue([]);
  db.tryoutQuestion.deleteMany.mockResolvedValue({ count: 0 });
});

function linked(type = 'SKD', optionWeights: number[] = []) {
  db.question.findUnique.mockResolvedValue({ id: 8, category: 'TWK', correctAnswer: 0, options: input.options.map((option, index) => ({ ...option, tkpValue: index === 0 ? 3 : 0 })), tryoutQuestions: [{ id: 4, optionWeights, tryout: { type } }] });
}

describe('question bank writes', () => {
  it.each(['', '?set=a', '?set=b', '?set=trial'])('keeps an empty bank empty on GET %s after deleting the final SKB question', async (query) => {
    db.question.findMany.mockResolvedValue([]);
    expect((await DELETE(deletion())).status).toBe(200);

    const response = await GET(new NextRequest(`http://localhost/api/questions${query}`));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ questions: [] });
    expect(db.question.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { deletedAt: null } }));
    expect(db.question.createMany).not.toHaveBeenCalled();
    expect(db.questionOption.createMany).not.toHaveBeenCalled();
  });

  it('deletes an unused SKB question without changing its classification', async () => {
    db.question.findUnique.mockResolvedValue({ id: 8, category: 'SKB', usages: ['SKB'] });
    expect((await DELETE(deletion())).status).toBe(200);
    expect(db.question.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: 8, deletedAt: null }, data: { deletedAt: expect.any(Date) },
    });
    expect(db.questionOption.deleteMany).not.toHaveBeenCalled();
  });

  it('guards all methods before accessing the database', async () => {
    db.auth.mockResolvedValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }));
    for (const handler of [GET, POST, PUT, DELETE]) expect((await handler(deletion())).status).toBe(403);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('creates standalone questions with base weights and without tryout links', async () => {
    expect((await POST(request(input, 'POST'))).status).toBe(201);
    expect(db.question.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ question: input.question, usages: ['SKD'] }) }));
    expect(db.questionOption.createMany.mock.calls[0][0].data[1].tkpValue).toBe(9);
    expect(db.tryoutQuestion.update).not.toHaveBeenCalled();
  });

  it('rejects incomplete questions before writing', async () => {
    expect((await POST(request({ ...input, options: [] }, 'POST'))).status).toBe(400);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('requires explicit confirmation before editing a linked question', async () => {
    linked();
    expect((await PUT(request({ ...input, id: 8 }))).status).toBe(409);
    expect(db.question.update).not.toHaveBeenCalled();
    expect(db.questionOption.deleteMany).not.toHaveBeenCalled();
  });

  it('updates shared content and bank weights while preserving explicit tryout weights', async () => {
    linked('SKD', [7, 2, 0, 0, 0]);
    expect((await PUT(request({ ...input, id: 8, confirmSharedEdit: true }))).status).toBe(200);
    expect(db.tryoutQuestion.update).not.toHaveBeenCalled();
    expect(db.question.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ question: input.question, correctAnswer: 1 }) }));
    expect(db.questionOption.createMany.mock.calls[0][0].data[1].tkpValue).toBe(9);
  });

  it.each([['SKD', [3, 0, 0, 0, 0]], ['SKB', [5, 0, 0, 0, 0]]])('freezes legacy %s weights using the previous key and defaults before bank edits', async (type, expected) => {
    linked(type as string);
    expect((await PUT(request({ ...input, id: 8, confirmSharedEdit: true }))).status).toBe(200);
    expect(db.tryoutQuestion.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { optionWeights: expected } });
  });

  it('rejects category changes incompatible with linked SKD tryouts', async () => {
    linked();
    expect((await PUT(request({ ...input, category: 'SKB', usages: ['SKB'], id: 8, confirmSharedEdit: true }))).status).toBe(409);
    expect(db.question.update).not.toHaveBeenCalled();
  });

  it('rejects clearing keys required by linked SKB tryouts', async () => {
    linked('SKB');
    expect((await PUT(request({ ...input, category: 'TKP', correctAnswer: null, id: 8, confirmSharedEdit: true }))).status).toBe(409);
    expect(db.question.update).not.toHaveBeenCalled();
  });

  it('soft-deletes the question and unlinks every tryout in the same serializable transaction', async () => {
    db.$queryRaw.mockResolvedValue([{ id: 7 }, { id: 9 }]);
    db.tryoutQuestion.deleteMany.mockResolvedValue({ count: 2 });
    expect((await DELETE(deletion())).status).toBe(200);
    expect(db.question.update).toHaveBeenCalledWith({ where: { id: 8, deletedAt: null }, data: { deletedAt: expect.any(Date) } });
    expect(db.tryoutQuestion.deleteMany).toHaveBeenCalledWith({ where: { questionId: 8 } });
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
    expect(db.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(db.question.update.mock.invocationCallOrder[0]);
    expect(db.question.update.mock.invocationCallOrder[0]).toBeLessThan(db.tryoutQuestion.deleteMany.mock.invocationCallOrder[0]);
  });

  it('does not unlink anything when the question is missing or already deleted', async () => {
    db.question.update.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }));
    expect((await DELETE(deletion())).status).toBe(409);
    expect(db.tryoutQuestion.deleteMany).not.toHaveBeenCalled();
  });

  it('reports unlink failures instead of claiming deletion succeeded', async () => {
    db.tryoutQuestion.deleteMany.mockRejectedValueOnce(new Error('unlink failed'));
    expect((await DELETE(deletion())).status).toBe(409);
  });

  it('reports transaction conflicts without partially saving the form', async () => {
    db.$transaction.mockRejectedValueOnce(Object.assign(new Error('transaction conflict'), { code: 'P2034' }));
    const response = await PUT(request({ ...input, id: 8 }));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain('Muat ulang');
  });
});
