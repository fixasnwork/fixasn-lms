import { describe, expect, it } from 'vitest';
import { buildReportShareData, reportShareWebsite } from './reportShare';
import type { AttemptWithTryout } from '@/hooks/useTryoutQueries';
import type { Question } from './types';

function fixture(): AttemptWithTryout {
  const categories = ['TWK', 'TIU', 'TKP'] as const;
  const topics = ['Nasionalisme', 'Silogisme', 'Pelayanan Publik'];
  const questions: Question[] = categories.flatMap((category, group) => Array.from({ length: 5 }, (_, index) => ({
    id: group * 5 + index, category, topicId: group + 1, topicName: topics[group], question: 'Soal', correctAnswer: category === 'TKP' ? null : 0,
    questionImage: null, explanation: null, explanationImage: null, createdAt: '', updatedAt: '',
    options: Array.from({ length: 5 }, (_, option) => ({ id: option, questionId: index, optionIndex: option, optionText: String(option), optionImage: null, tkpValue: category === 'TKP' ? option + 1 : option === 0 ? 5 : 0 })),
  })));
  return {
    attempt: { id: 'private-attempt-id', userId: 'private@example.com', tryoutId: 1, twkScore: 20, tiuScore: 5, tkpScore: 20, totalScore: 45,
      finishedAt: '2026-12-02T20:00:00Z', createdAt: '2026-12-02T19:00:00Z', updatedAt: '', timeLeftSeconds: 300,
      answers: Object.fromEntries(questions.map((q, index) => [index, q.category === 'TKP' ? 3 : q.category === 'TWK' ? index < 4 ? 0 : 1 : index === 5 ? 0 : 1])), raguRagu: {} },
    tryout: { id: 1, name: 'Tryout SKD 1', type: 'SKD', durationMin: 60, questions, passingGrade: { type: 'SKD', preset: 'custom', twk: 10, tiu: 10, tkp: 15 }, isTrial: false, sortOrder: 0, startDate: null, endDate: null, createdAt: '', updatedAt: '' },
  };
}

describe('report share data', () => {
  it('projects saved scores, real PG differences, and topic insights using the current branding', () => {
    const data = buildReportShareData(fixture(), { namaApp: 'Brand Kita', themePrimary: '#123456' }, 'https://example.com/tryout/private-attempt-id/raport');
    expect(data).toMatchObject({ score: 45, maximum: 75, passed: false, answered: 15, duration: '55 m 0 dtk', date: '3 Des 2026', brand: { name: 'Brand Kita', primary: '#123456' } });
    expect(data.categories[0]).toMatchObject({ category: 'TWK', score: 20, threshold: 10, difference: 10 });
    expect(data.categories[1]).toMatchObject({ category: 'TIU', score: 5, threshold: 10, difference: -5 });
    expect(data.strongest).toEqual({ name: 'Nasionalisme', percentage: 80 });
    expect(data.weakest).toEqual({ name: 'Silogisme', percentage: 20 });
  });

  it('shows only the public domain without a caption, private attempt URL, email, or identity', () => {
    const data = buildReportShareData(fixture(), {}, 'https://example.com/tryout/private-attempt-id/raport?email=private@example.com');
    expect(data.websiteLabel).toBe('example.com');
    expect(reportShareWebsite('https://example.com/private?email=private@example.com').pathname).toBe('/');
    expect(JSON.stringify(data)).not.toContain('private-attempt-id');
    expect(JSON.stringify(data)).not.toContain('private@example.com');
    expect(data).not.toHaveProperty('caption');
    expect(data.filename).toMatch(/\.png$/);
  });

  it('does not fabricate historical maximums or PG for an unconfigured SKB target', () => {
    const props = fixture();
    props.tryout.passingGradeUsesCurrentQuestions = true;
    const historical = buildReportShareData(props, {}, 'https://example.com');
    expect(historical.maximum).toBeNull();
    expect(historical.categories.every((entry) => entry.maximum == null)).toBe(true);
    props.tryout.type = 'SKB';
    props.tryout.passingGrade = { type: 'SKB', target: null };
    props.tryout.questions = props.tryout.questions.map((question) => ({ ...question, category: 'SKB' }));
    const skb = buildReportShareData(props, {}, 'https://example.com');
    expect(skb.type).toBe('SKB');
    expect(skb.passed).toBeNull();
    expect(skb.categories[0].threshold).toBeNull();
  });

  it('uses actual SKB target status and hides insights based on tiny topic samples', () => {
    const props = fixture();
    props.tryout.type = 'SKB';
    props.tryout.passingGrade = { type: 'SKB', target: 45 };
    props.tryout.questions = props.tryout.questions.slice(0, 1).map((question) => ({ ...question, category: 'SKB' }));
    const data = buildReportShareData(props, {}, 'https://example.com');
    expect(data.passed).toBe(true);
    expect(data.strongest).toBeNull();
    expect(data.weakest).toBeNull();
  });

  it('rejects unfinished attempts and unsafe public URL protocols', () => {
    const props = fixture(); props.attempt.finishedAt = null;
    expect(() => buildReportShareData(props, {}, 'https://example.com')).toThrow('Selesaikan tryout');
    expect(() => reportShareWebsite('javascript:alert(1)')).toThrow('Alamat web tidak valid');
  });
});
