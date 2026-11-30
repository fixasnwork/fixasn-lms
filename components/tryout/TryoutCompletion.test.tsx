import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import TryoutCompletion from './TryoutCompletion';
import type { Question } from '@/lib/types';

afterEach(cleanup);
describe('SKB basic results', () => {
  it('shows the saved total and review actions without the deferred report or ranking', () => {
    const question: Question = {
      id: 1, category: 'SKB', question: 'Question', correctAnswer: 0, questionImage: null,
      explanation: null, explanationImage: null, createdAt: '', updatedAt: '',
      options: Array.from({ length: 5 }, (_, i) => ({ id: i, questionId: 1, optionIndex: i, optionText: String(i), optionImage: null, tkpValue: i === 0 ? 5 : 0 })),
    };
    // No query provider: rendering a ranking query here would fail this test.
    render(<TryoutCompletion questions={[question]} answers={{ 0: 0 }} totalScore={5} tryoutId={1} onReview={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pembahasan' })).toBeInTheDocument();
    expect(screen.queryByText('Statistik jawaban')).toBeNull();
    expect(screen.queryByText('Ranking tryout')).toBeNull();
  });
});
