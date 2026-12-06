import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AdminPackagesClient from './AdminPackagesClient';

const state = vi.hoisted(() => ({ remove: vi.fn() }));
vi.mock('@/hooks/useTryoutQueries', () => ({
  usePackages: () => ({ data: [{ id: 7, name: 'Paket Lengkap', description: '', price: 75000, isTrial: false, includesVideoPembelajaran: true, startDate: null, endDate: null }], isPending: false }),
  useAdminPackageContents: () => ({ data: {}, isPending: false }),
  useDeletePackage: () => ({ mutate: state.remove, isPending: false, error: null }),
}));
vi.mock('./PackageForm', () => ({ default: () => null }));
vi.mock('./PackageTryoutDialog', () => ({ default: () => null }));
vi.mock('./PackageContentBadges', () => ({ default: () => null }));

describe('package deletion confirmation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('explains access revocation and only deletes after confirmation', () => {
    render(<AdminPackagesClient />);
    const trigger = screen.getByRole('button', { name: 'Hapus Paket Lengkap' });
    expect(trigger).toHaveTextContent('Hapus');
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Hapus Paket?' });
    expect(dialog).toHaveTextContent('akses peserta melalui paket ini akan dihentikan');
    expect(dialog).toHaveTextContent('termasuk peserta yang sudah membeli');
    expect(dialog).toHaveTextContent('Riwayat pembayaran dan pembelian tetap tersimpan');
    expect(state.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Hapus Paket', exact: true }));
    expect(state.remove).toHaveBeenCalledWith(7, expect.any(Object));
  });

  it('cancels without deleting the package', () => {
    render(<AdminPackagesClient />);
    fireEvent.click(screen.getByRole('button', { name: 'Hapus Paket Lengkap' }));
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(state.remove).not.toHaveBeenCalled();
  });
});
