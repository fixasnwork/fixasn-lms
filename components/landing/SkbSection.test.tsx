import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useTryouts } from '@/hooks/useTryoutQueries';
import type { Package, Tryout } from '@/lib/types';
import { SkbSection } from './SkbSection';

vi.mock('@/hooks/useTryoutQueries', () => ({ useTryouts: vi.fn() }));

const pkg: Package = {
  id: 1, name: 'Paket SKB', description: '', price: 100000, isTrial: false,
  includesVideoPembelajaran: false, startDate: '2000-01-01', endDate: null,
  createdAt: '', updatedAt: '',
};
const tryout: Tryout = {
  id: 1, name: 'Latihan', type: 'SKB', positionId: 1, positionName: 'Perawat',
  isTrial: false, sortOrder: 0, durationMin: 90, questions: [], _questionCount: 50,
  startDate: '2000-01-01', endDate: null, createdAt: '', updatedAt: '',
};

function mockTryouts(data: Record<string, Tryout[]> = {}, isPending = false, isError = false) {
  vi.mocked(useTryouts).mockReturnValue({ data, isPending, isError } as ReturnType<typeof useTryouts>);
}

afterEach(cleanup);

describe('SkbSection', () => {
  it('links to an available SKB package without displaying the position picker', () => {
    mockTryouts({
      1: [tryout, { ...tryout, id: 2 },
        { ...tryout, id: 3, type: 'SKD', positionId: 2, positionName: 'SKD' },
        { ...tryout, id: 4, positionId: 3, positionName: 'Tanpa soal', _questionCount: 0 },
        { ...tryout, id: 5, positionId: 4, positionName: 'Berakhir', endDate: '2000-01-02' }],
      2: [{ ...tryout, positionId: 5, positionName: 'Paket belum dibuka' }],
      3: [{ ...tryout, positionId: 6, positionName: 'Paket trial' }],
    });
    render(<SkbSection packages={[pkg, { ...pkg, id: 2, startDate: null }, { ...pkg, id: 3, isTrial: true }]} />);

    expect(screen.queryByText('Temukan jabatan pilihanmu')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Pilihan jabatan SKB' })).not.toBeInTheDocument();
    expect(screen.queryByText('Perawat')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Belajar Sekarang' })).toHaveAttribute('href', '#paket-1');
    for (const name of ['SKD', 'Tanpa soal', 'Berakhir', 'Paket belum dibuka', 'Paket trial']) {
      expect(screen.queryByText(name)).not.toBeInTheDocument();
    }
  });

  it('keeps the introduction and package link when no SKB packages are available', () => {
    mockTryouts();
    render(<SkbSection packages={[]} />);
    expect(screen.getByRole('heading', { name: /Mantapkan SKB Kesehatan/ })).toBeInTheDocument();
    expect(screen.queryByText(/Belum ada paket SKB/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Belajar Sekarang' })).toHaveAttribute('href', '#paket');
  });

  it('keeps the package link available while fetching', () => {
    mockTryouts({}, true);
    render(<SkbSection packages={[pkg]} />);
    expect(screen.getByRole('link', { name: 'Belajar Sekarang' })).toHaveAttribute('href', '#paket');
    expect(screen.queryByText('Memuat pilihan jabatan...')).not.toBeInTheDocument();
    expect(screen.queryByText(/Belum ada paket SKB/)).not.toBeInTheDocument();
  });

  it('falls back to the package section when tryouts cannot be loaded', () => {
    mockTryouts({}, false, true);
    render(<SkbSection packages={[pkg]} />);
    expect(screen.getByRole('link', { name: 'Belajar Sekarang' })).toHaveAttribute('href', '#paket');
    expect(screen.queryByText(/Pilihan jabatan belum dapat dimuat/)).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Pilihan jabatan SKB' })).not.toBeInTheDocument();
  });
});
