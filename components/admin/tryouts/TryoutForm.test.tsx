import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TryoutForm from './TryoutForm';
import type { Tryout } from '@/lib/types';

const { create, update, state } = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), state: { failed: false } }));
vi.mock('@/hooks/useTryoutQueries', () => ({
  useCreateTryout: () => ({ mutate: create, isPending: false, error: null }),
  useUpdateTryout: () => ({ mutate: update, isPending: false, error: null }),
}));
vi.mock('@/hooks/usePositions', () => ({ usePositions: () => ({ data: [{ id: 1, name: 'Perawat', isActive: true }, { id: 2, name: 'Analis', isActive: false }], isPending: false, isError: state.failed, refetch: vi.fn() }) }));
vi.mock('@/components/admin/AdminSelect', () => ({
  default: ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) => <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>,
}));

const tryout: Tryout = { id: 7, name: 'Latihan SKB', type: 'SKB', positionId: 2, positionName: 'Analis', durationMin: 90, sortOrder: 1, isTrial: false, startDate: '2026-01-01T00:00:00Z', endDate: '2026-12-31T00:00:00Z', questions: [], createdAt: '', updatedAt: '' };

describe('TryoutForm', () => {
  beforeEach(() => { vi.clearAllMocks(); state.failed = false; });

  it('requires an active SKB position when creating a tryout', () => {
    render(<TryoutForm onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tipe tryout'), { target: { value: 'SKB' } });
    expect(screen.getByRole('button', { name: 'Tambah Tryout' })).toBeDisabled();
    expect(screen.queryByRole('option', { name: 'Analis (Nonaktif)' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nama tryout'), { target: { value: '  SKB Perawat  ' } });
    fireEvent.change(screen.getByLabelText('Jabatan SKB'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Tryout' }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: 'SKB Perawat', type: 'SKB', positionId: 1 }), expect.any(Object));
  });

  it('retains the existing inactive position and clears saved schedule dates', () => {
    render(<TryoutForm tryout={tryout} onClose={vi.fn()} />);
    expect(screen.getByRole('option', { name: 'Analis (Nonaktif)' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Tanggal mulai'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Tanggal selesai'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ id: 7, type: 'SKB', positionId: 2, startDate: null, endDate: null }), expect.any(Object));
  });

  it('sends a null position when switching to SKD', () => {
    render(<TryoutForm tryout={tryout} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tipe tryout'), { target: { value: 'SKD' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ type: 'SKD', positionId: null }), expect.any(Object));
  });

  it('blocks saving SKB while the positions query has failed', () => {
    state.failed = true;
    render(<TryoutForm tryout={tryout} onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Simpan Perubahan' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Gagal memuat jabatan.');
  });

  it('rejects an inverted availability period', () => {
    render(<TryoutForm tryout={tryout} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tanggal mulai'), { target: { value: '2027-01-02T12:00' } });
    fireEvent.change(screen.getByLabelText('Tanggal selesai'), { target: { value: '2027-01-01T12:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tanggal selesai harus setelah tanggal mulai.');
    expect(update).not.toHaveBeenCalled();
  });
});
