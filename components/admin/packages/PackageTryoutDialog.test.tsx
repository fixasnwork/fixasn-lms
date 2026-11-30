import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PackageTryoutDialog from './PackageTryoutDialog';
import type { Package } from '@/lib/types';

const { state, save } = vi.hoisted(() => ({ state: { failed: false, assignedIds: [1] }, save: vi.fn() }));
const catalog = [
  { id: 1, name: 'Latihan SKD', type: 'SKD', durationMin: 100, _questionCount: 110 },
  { id: 2, name: 'Latihan SKB', type: 'SKB', positionId: 4, positionName: 'Perawat', durationMin: 90, _questionCount: 100 },
  { id: 3, name: 'Latihan SKB Analis', type: 'SKB', positionId: 5, positionName: 'Analis', durationMin: 90, _questionCount: 100 },
];
vi.mock('./PackageSelect', () => ({
  default: ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) => <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>,
}));
vi.mock('@/hooks/useTryoutQueries', () => ({
  useAllTryouts: () => ({ data: catalog, isPending: false, isError: false, refetch: vi.fn() }),
  usePackageTryouts: () => ({ data: state.assignedIds.map((id) => ({ id })), isPending: false, isError: state.failed, refetch: vi.fn() }),
  useSetPackageTryouts: () => ({ mutate: save, isPending: false, error: null }),
}));

const pkg: Package = {
  id: 7, name: 'Paket Lengkap', description: '', price: 75000, isTrial: false,
  includesVideoPembelajaran: true, startDate: null, endDate: null, createdAt: '', updatedAt: '',
};

describe('PackageTryoutDialog', () => {
  beforeEach(() => { vi.clearAllMocks(); state.failed = false; state.assignedIds = [1]; });

  it('blocks saving if assigned tryouts failed to load', () => {
    state.failed = true;
    render(<PackageTryoutDialog pkg={pkg} onClose={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Daftar tryout belum berhasil dimuat.');
    expect(screen.getByRole('button', { name: /Simpan/ })).toBeDisabled();
    expect(save).not.toHaveBeenCalled();
  });

  it('preserves edits through search and refetch without dropping hidden selections', () => {
    const { rerender } = render(<PackageTryoutDialog pkg={pkg} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /^Latihan SKB(?! Analis)/ }));
    state.assignedIds = [1];
    rerender(<PackageTryoutDialog pkg={pkg} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Cari tryout'), { target: { value: 'SKD' } });
    expect(screen.queryByRole('checkbox', { name: /Latihan SKB/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan (2 tryout)' }));
    expect(save).toHaveBeenCalledWith({ packageId: 7, tryoutIds: [1, 2] }, expect.any(Object));
  });

  it('filters SKB by position and preserves SKD selections when saving', () => {
    render(<PackageTryoutDialog pkg={pkg} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Filter tipe tryout'), { target: { value: 'SKB' } });
    fireEvent.change(screen.getByLabelText('Filter jabatan SKB'), { target: { value: '4' } });
    expect(screen.queryByRole('checkbox', { name: /Latihan SKD/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Latihan SKB Analis/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Latihan SKB/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan (2 tryout)' }));
    expect(save).toHaveBeenCalledWith({ packageId: 7, tryoutIds: [1, 2] }, expect.any(Object));
  });

  it('clears the position filter when switching from SKB to SKD and back', () => {
    render(<PackageTryoutDialog pkg={pkg} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Filter tipe tryout'), { target: { value: 'SKB' } });
    fireEvent.change(screen.getByLabelText('Filter jabatan SKB'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Filter tipe tryout'), { target: { value: 'SKD' } });
    expect(screen.getByRole('checkbox', { name: /Latihan SKD/ })).toBeChecked();
    expect(screen.queryByLabelText('Filter jabatan SKB')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter tipe tryout'), { target: { value: 'SKB' } });
    expect(screen.getByLabelText('Filter jabatan SKB')).toHaveValue('all');
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });
});
