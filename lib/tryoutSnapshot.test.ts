import { describe, expect, it } from 'vitest';
import { makeTryoutSnapshot, readTryoutSnapshot, snapshotJson, snapshotScoreError } from './tryoutSnapshot';
import { calculateScoring } from './scoring';

function source() {
  const date = new Date('2026-11-30T00:00:00Z');
  return {
    id: 1, name: 'Tryout', type: 'SKD', positionId: null, position: null,
    isTrial: false, durationMin: 80, sortOrder: 0, startDate: null, endDate: null,
    createdAt: date, updatedAt: date, deletedAt: null, createdBy: null, createdIP: null, updatedBy: null, updatedIP: null,
    tryoutQuestions: [{ id: 1, tryoutId: 1, questionId: 1, sortOrder: 0, optionWeights: [] as number[], createdAt: date, updatedAt: date,
      question: { id: 1, category: 'TWK', usages: ['SKD'], topicId: 1, topic: { id: 1, category: 'TWK', name: 'Materi', createdAt: date, updatedAt: date },
        question: 'Versi awal', questionImage: '/question.png', correctAnswer: 1, explanation: 'Pembahasan awal', explanationImage: '/explanation.png',
        createdAt: date, updatedAt: date, deletedAt: null, createdBy: null, createdIP: null, updatedBy: null, updatedIP: null,
        options: Array.from({ length: 5 }, (_, i) => ({ id: i + 1, questionId: 1, optionIndex: i, optionText: `Pilihan ${i}`, optionImage: null, tkpValue: null, createdAt: date, updatedAt: date })),
      },
    }],
  };
}

describe('immutable attempt snapshots', () => {
  it('freezes configured passing grades separately from later admin edits', () => {
    const original = { ...source(), passingGrade: { type: 'SKD', preset: 'custom', twk: 13, tiu: 16, tkp: 166 } };
    const snapshot = snapshotJson(makeTryoutSnapshot(original));
    original.passingGrade.twk = 20;
    expect(readTryoutSnapshot(snapshot)?.passingGrade).toEqual({ type: 'SKD', preset: 'custom', twk: 13, tiu: 16, tkp: 166 });
    expect(makeTryoutSnapshot({ ...source(), type: 'SKB' }).passingGrade).toEqual({ type: 'SKB', target: null });
  });
  it('freezes content, option order, key, topic, images, duration and weights across edits', () => {
    const original = source();
    const snapshot = snapshotJson(makeTryoutSnapshot(original));
    original.name = 'Nama baru'; original.durationMin = 100;
    original.tryoutQuestions[0].question.question = 'Diubah';
    original.tryoutQuestions[0].question.correctAnswer = 0;
    original.tryoutQuestions[0].question.topic.name = 'Topik baru';
    original.tryoutQuestions[0].question.options.reverse();
    const stored = readTryoutSnapshot(snapshot)!;
    expect(stored.name).toBe('Tryout'); expect(stored.durationMin).toBe(80);
    expect(stored.questions[0]).toMatchObject({ question: 'Versi awal', correctAnswer: 1, topicName: 'Materi', questionImage: '/question.png', explanationImage: '/explanation.png' });
    expect(stored.questions[0].options[0].optionText).toBe('Pilihan 0');
    expect(calculateScoring(stored.questions, { 0: 1 }).total).toBe(1);
  });
  it('gives reused SKD questions SKB defaults without mutating their source', () => {
    const skd = source(); const skb = { ...skd, type: 'SKB' };
    const version = makeTryoutSnapshot(skb);
    expect(version.questions[0].category).toBe('SKB');
    expect(version.questions[0].optionWeights).toEqual([0, 5, 0, 0, 0]);
    expect(calculateScoring(version.questions, { 0: 1 }).total).toBe(5);
    expect(calculateScoring(makeTryoutSnapshot(skd).questions, { 0: 1 }).total).toBe(1);
  });
  it('honors custom per-tryout weights, even when the key is worth zero', () => {
    const data = source(); data.type = 'SKB'; data.tryoutQuestions[0].optionWeights = [3, 0, 2, 0, 0];
    expect(calculateScoring(makeTryoutSnapshot(data).questions, { 0: 0 }).total).toBe(3);
    expect(calculateScoring(makeTryoutSnapshot(data).questions, { 0: 1 }).total).toBe(0);
    expect(calculateScoring(makeTryoutSnapshot(data).questions, {}).total).toBe(0);
  });
  it('keeps legacy null snapshots distinguishable and rejects an overflowing maximum score', () => {
    expect(readTryoutSnapshot(null)).toBeNull();
    const data = source(); data.tryoutQuestions[0].optionWeights = [2147483647, 0, 0, 0, 0];
    data.tryoutQuestions.push({ ...data.tryoutQuestions[0], id: 2 });
    expect(snapshotScoreError(makeTryoutSnapshot(data))).not.toBeNull();
  });
});
