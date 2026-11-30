import { describe, expect, it } from 'vitest';
import { validateQuestion, type AdminQuestionInput } from './questionValidation';

function input(overrides: Partial<AdminQuestionInput> = {}): AdminQuestionInput {
  return { category: 'SKB', usages: ['SKB'], question: 'Basis data?', correctAnswer: 0,
    options: ['A', 'B', 'C', 'D', 'E'].map((optionText, optionIndex) => ({ optionIndex, optionText, tkpValue: optionIndex === 0 ? 5 : 0 })), ...overrides };
}

describe('shared SKD/SKB question validation', () => {
  it('accepts a shared SKD question with multiple job labels', () => {
    expect(validateQuestion(input({ category: 'TIU', usages: ['SKD', 'SKB'], positionIds: [1, 2] }))).toBeNull();
  });
  it('rejects an uncategorized question marked for SKD', () => {
    expect(validateQuestion(input({ usages: ['SKD', 'SKB'] }))).not.toBeNull();
  });
  it('requires all five options, allowing image-only questions and options', () => {
    const body = input();
    expect(validateQuestion({ ...body, options: body.options?.slice(0, 4) })).not.toBeNull();
    expect(validateQuestion(input({ question: '', questionImage: '/question.png', options: Array.from({ length: 5 }, (_, optionIndex) => ({ optionIndex, optionImage: `/option-${optionIndex}.png` })) }))).toBeNull();
  });
  it.each([null, undefined, -1, 5, 1.5])('rejects invalid SKB keys: %s', (correctAnswer) => {
    expect(validateQuestion(input({ correctAnswer }))).not.toBeNull();
  });
  it('permits keyless TKP for SKD but requires a key when also used in SKB', () => {
    expect(validateQuestion(input({ category: 'TKP', usages: ['SKD'], correctAnswer: null }))).toBeNull();
    expect(validateQuestion(input({ category: 'TKP', usages: ['SKD', 'SKB'], correctAnswer: null }))).not.toBeNull();
    expect(validateQuestion(input({ category: 'TKP', usages: ['SKD'], correctAnswer: 8 }))).not.toBeNull();
  });
  it('accepts custom option weights including zero, rejecting negative and fractional weights', () => {
    expect(validateQuestion(input({ optionWeights: [0, 3, 5, 10, 0] }))).toBeNull();
    expect(validateQuestion(input({ optionWeights: [5, -1, 0, 0, 0] }))).not.toBeNull();
    expect(validateQuestion(input({ optionWeights: [5, 0.5, 0, 0, 0] }))).not.toBeNull();
  });
});
