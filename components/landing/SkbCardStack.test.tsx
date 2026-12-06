import { createElement, type ComponentProps } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SkbCardStack } from './SkbCardStack';

vi.mock('motion/react', () => ({
  useReducedMotion: () => false,
  motion: {
    button: (props: ComponentProps<'button'>) => createElement('button', {
      onClick: props.onClick,
      'aria-label': props['aria-label'],
      'aria-pressed': props['aria-pressed'],
    }, props.children),
  },
}));

function advanceCard() {
  act(() => vi.advanceTimersByTime(4500));
}

function expectFront(title: string) {
  expect(screen.getByRole('button', { name: `${title}, kartu terdepan. Geser untuk mengganti kartu` }))
    .toHaveAttribute('aria-pressed', 'true');
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('SkbCardStack autoplay', () => {
  it('continues through multiple complete loops while hovered and focused after manual selection', () => {
    render(<SkbCardStack />);
    fireEvent.mouseEnter(screen.getByRole('region'));
    const report = screen.getByRole('button', { name: 'Tampilkan kartu Rapor & Analisis di depan' });
    fireEvent.focus(report);
    fireEvent.click(report);
    expectFront('Rapor & Analisis');

    for (let loop = 0; loop < 3; loop++) {
      advanceCard();
      expectFront('Pembahasan Soal');
      advanceCard();
      expectFront('SKB Kesehatan');
      advanceCard();
      expectFront('Rapor & Analisis');
    }
  });

  it('autoplays without a play or pause button', () => {
    render(<SkbCardStack />);
    expect(screen.queryByRole('button', { name: /pergantian otomatis/ })).not.toBeInTheDocument();
    advanceCard();
    expectFront('Rapor & Analisis');
    advanceCard();
    expectFront('Pembahasan Soal');
  });
});
