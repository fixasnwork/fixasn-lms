import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TryoutEditor from './TryoutEditor';

const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace }) }));
vi.mock('@/hooks/useTryoutQueries', () => ({ useAllTryouts: () => ({ data: [{ id: 7, name: 'Tryout Tujuh', type: 'SKD' }], isPending: false, isFetching: false, isError: false }) }));
vi.mock('./TryoutForm', () => ({ default: ({ onSaved }: { onSaved: (saved: { id: number }) => void }) => <div><input aria-label="Draft pengaturan" defaultValue="" /><button onClick={() => onSaved({ id: 7 })}>Simpan Pengaturan</button></div> }));
vi.mock('./TryoutQuestions', () => ({ default: () => <p>Daftar soal tryout</p> }));

describe('TryoutEditor', () => {
  beforeEach(() => vi.clearAllMocks());

  it('disables questions until creation succeeds and then opens the saved tryout questions', () => {
    render(<TryoutEditor />);
    expect(screen.getByRole('tab', { name: 'Soal' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Pengaturan' }));
    expect(replace).toHaveBeenCalledWith('/admin/tryouts/7/edit?tab=soal');
  });

  it('retains the settings draft while switching between tabs', () => {
    render(<TryoutEditor tryoutId={7} />);
    fireEvent.change(screen.getByLabelText('Draft pengaturan'), { target: { value: 'Perubahan belum disimpan' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Soal' }));
    expect(screen.getByText('Daftar soal tryout')).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Pengaturan Tryout' }));
    expect(screen.getByLabelText('Draft pengaturan')).toHaveValue('Perubahan belum disimpan');
  });

  it('supports opening directly on the questions tab', () => {
    render(<TryoutEditor tryoutId={7} initialTab="soal" />);
    expect(screen.getByRole('tab', { name: 'Soal' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Daftar soal tryout')).toBeVisible();
  });
});
