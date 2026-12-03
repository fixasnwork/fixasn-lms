import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TryoutForm from './TryoutForm';
import type { Tryout } from '@/lib/types';

const { create, update, savePosition, state } = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), savePosition: vi.fn(), state: { failed: false } }));
vi.mock('@/hooks/useTryoutQueries', () => ({
  useCreateTryout: () => ({ mutate: create, isPending: false, error: null }),
  useUpdateTryout: () => ({ mutate: update, isPending: false, error: null }),
}));
vi.mock('@/hooks/usePositions', () => ({
  usePositions: () => ({ data: [{ id: 1, name: 'Perawat', isActive: true }, { id: 2, name: 'Analis', isActive: false }], isPending: false, isError: state.failed, refetch: vi.fn() }),
  useSavePosition: () => ({ mutate: savePosition, reset: vi.fn(), isPending: false, error: null }),
}));
vi.mock('@/components/admin/AdminSelect', () => ({
  default: ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) => <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>,
}));

const tryout: Tryout = { id: 7, name: 'Latihan SKB', type: 'SKB', positionId: 2, positionName: 'Analis', durationMin: 90, sortOrder: 1, isTrial: false, startDate: '2026-01-01T00:00:00Z', endDate: '2026-12-31T00:00:00Z', questions: [], createdAt: '', updatedAt: '' };

describe('TryoutForm', () => {
  beforeEach(() => { vi.clearAllMocks(); state.failed = false; });

  it('prefills old SKD definitions, saves custom thresholds, and restores the official preset', () => {
    render(<TryoutForm tryout={{ ...tryout, type: 'SKD', positionId: null }} onClose={vi.fn()} />);
    expect(screen.getByLabelText('PG TWK (poin)')).toHaveValue(65);
    expect(screen.getByLabelText('PG TIU (poin)')).toHaveValue(80);
    expect(screen.getByLabelText('PG TKP (poin)')).toHaveValue(166);
    fireEvent.change(screen.getByLabelText('PG TWK (poin)'), { target: { value: '13' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ passingGrade: { type: 'SKD', preset: 'custom', twk: 13, tiu: 80, tkp: 166 } }), expect.any(Object));
    fireEvent.click(screen.getByRole('button', { name: 'Gunakan Default CPNS' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ passingGrade: { type: 'SKD', preset: 'cpns-2026', twk: 65, tiu: 80, tkp: 166 } }), expect.any(Object));
  });

  it('keeps the SKB target opt-in and can explicitly disable an existing target', () => {
    render(<TryoutForm tryout={tryout} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Aktifkan target skor')).not.toBeChecked();
    fireEvent.click(screen.getByLabelText('Aktifkan target skor'));
    fireEvent.change(screen.getByLabelText('Target SKB (poin)'), { target: { value: '350' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ passingGrade: { type: 'SKB', target: 350 } }), expect.any(Object));
    fireEvent.click(screen.getByLabelText('Aktifkan target skor'));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ passingGrade: { type: 'SKB', target: null } }), expect.any(Object));
  });

  it('requires an active SKB position when creating a tryout', async () => {
    const user = userEvent.setup();
    render(<TryoutForm onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tipe tryout'), { target: { value: 'SKB' } });
    expect(screen.getByRole('button', { name: 'Tambah Tryout' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nama tryout'), { target: { value: '  SKB Perawat  ' } });
    await user.click(screen.getByRole('combobox', { name: 'Jabatan SKB' }));
    expect(screen.queryByRole('option', { name: 'Analis (Nonaktif)' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: 'Perawat' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Tryout' }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: 'SKB Perawat', type: 'SKB', positionId: 1 }), expect.any(Object));
  });

  it('retains the existing inactive position and clears saved schedule dates', () => {
    render(<TryoutForm tryout={tryout} onClose={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Jabatan SKB' })).toHaveValue('Analis (Nonaktif)');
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

  it('creates and selects a position without submitting or losing the tryout draft', async () => {
    const user = userEvent.setup();
    render(<TryoutForm onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tipe tryout'), { target: { value: 'SKB' } });
    fireEvent.change(screen.getByLabelText('Nama tryout'), { target: { value: 'SKB Baru' } });
    await user.type(screen.getByRole('combobox', { name: 'Jabatan SKB' }), 'Dokter');
    await user.click(await screen.findByRole('button', { name: /^Tambah jabatan/ }));
    expect(screen.getByLabelText('Nama jabatan')).toHaveValue('Dokter');
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jabatan' }));
    expect(create).not.toHaveBeenCalled();
    act(() => savePosition.mock.calls[0][1].onSuccess({ id: 9, name: 'Dokter', isActive: true }));
    expect(screen.getByRole('combobox', { name: 'Jabatan SKB' })).toHaveValue('Dokter');
    expect(screen.getByLabelText('Nama tryout')).toHaveValue('SKB Baru');
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Tryout' }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: 'SKB Baru', type: 'SKB', positionId: 9 }), expect.any(Object));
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
