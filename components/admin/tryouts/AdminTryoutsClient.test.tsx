import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import AdminTryoutsClient from './AdminTryoutsClient';

const { refetch, push, state } = vi.hoisted(() => ({ refetch: vi.fn(), push: vi.fn(), state: { failed: false } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
const common = { isTrial: false, durationMin: 100, sortOrder: 0, _questionCount: 110, startDate: '2000-01-01T00:00:00Z', endDate: null };
vi.mock('@/hooks/useTryoutQueries', () => ({ useAllTryouts: () => ({ data: [
  { ...common, id: 1, name: 'Latihan Dasar', type: 'SKD' },
  { ...common, id: 2, name: 'Latihan Perawat', type: 'SKB', positionId: 1, positionName: 'Perawat' },
  { ...common, id: 3, name: 'Latihan Analis', type: 'SKB', positionId: 2, positionName: 'Analis', startDate: '2099-01-01T00:00:00Z' },
], isPending: false, isFetching: false, isError: state.failed, refetch }) }));
vi.mock('@/components/admin/AdminSelect', () => ({
  default: ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) => <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>,
}));

describe('AdminTryoutsClient', () => {
  beforeEach(() => { vi.clearAllMocks(); state.failed = false; });

  it('combines type and position filters, and clears position when changing type', () => {
    render(<AdminTryoutsClient />);
    const table = within(screen.getByRole('table'));
    fireEvent.change(screen.getByLabelText('Filter tipe tryout'), { target: { value: 'SKB' } });
    fireEvent.change(screen.getByLabelText('Filter jabatan SKB'), { target: { value: '1' } });
    expect(table.getByText('Latihan Perawat')).toBeInTheDocument();
    expect(table.queryByText('Latihan Analis')).not.toBeInTheDocument();
    expect(table.queryByText('Latihan Dasar')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter tipe tryout'), { target: { value: 'SKD' } });
    expect(table.getByText('Latihan Dasar')).toBeInTheDocument();
    expect(screen.queryByLabelText('Filter jabatan SKB')).not.toBeInTheDocument();
  });

  it('combines name search with schedule status', () => {
    render(<AdminTryoutsClient />);
    fireEvent.change(screen.getByLabelText('Cari tryout'), { target: { value: 'Analis' } });
    fireEvent.change(screen.getByLabelText('Filter status tryout'), { target: { value: 'active' } });
    expect(screen.getByText('Tryout tidak ditemukan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Filter' }));
    expect(within(screen.getByRole('table')).getByText('Latihan Analis')).toBeInTheDocument();
  });

  it('retains the list and offers retry after a background refresh fails', () => {
    state.failed = true;
    render(<AdminTryoutsClient />);
    expect(screen.getByRole('alert')).toHaveTextContent('Menampilkan data tryout terakhir.');
    expect(within(screen.getByRole('table')).getByText('Latihan Dasar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('opens dedicated pages for create and edit instead of a dialog', () => {
    render(<AdminTryoutsClient />);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Tryout' }));
    expect(push).toHaveBeenCalledWith('/admin/tryouts/new');
    fireEvent.click(within(screen.getByRole('table')).getByRole('button', { name: 'Edit Latihan Perawat' }));
    expect(push).toHaveBeenCalledWith('/admin/tryouts/2/edit');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
