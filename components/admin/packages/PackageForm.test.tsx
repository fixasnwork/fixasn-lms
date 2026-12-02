import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PackageForm from './PackageForm';
import type { Package } from '@/lib/types';

const { create, update, notify } = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), notify: vi.fn() }));
vi.mock('@/hooks/usePackageGroups', () => ({ usePackageGroups: () => ({ data: { hasAccess: true, telegramGroupUrl: 'https://t.me/+existing', whatsappGroupUrl: null }, isPending: false, isError: false }) }));
vi.mock('@/hooks/useTryoutQueries', () => ({
  useCreatePackage: () => ({ mutate: create, isPending: false, error: null }),
  useUpdatePackage: () => ({ mutate: update, isPending: false, error: null }),
}));
vi.mock('sonner', () => ({ toast: { success: notify } }));

const pkg: Package = {
  id: 7, name: 'Paket Lengkap', description: 'Tryout dan video', price: 75000,
  isTrial: false, includesVideoPembelajaran: true, accessDurationMonths: 3,
  benefits: ['Pembahasan lengkap'], startDate: '2026-01-01T00:00:00.000Z',
  endDate: '2026-12-31T00:00:00.000Z', createdAt: '', updatedAt: '',
};

describe('PackageForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('clears saved sales dates while retaining video access and benefits', () => {
    render(<PackageForm pkg={pkg} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tanggal mulai'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Tanggal selesai'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      id: 7, startDate: null, endDate: null, includesVideoPembelajaran: true,
      benefits: ['Pembahasan lengkap'], accessDurationMonths: 3,
    }), expect.any(Object));
  });

  it('rejects an inverted sales period before sending a mutation', () => {
    render(<PackageForm pkg={pkg} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Tanggal mulai'), { target: { value: '2027-01-02T12:00' } });
    fireEvent.change(screen.getByLabelText('Tanggal selesai'), { target: { value: '2027-01-01T12:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tanggal selesai harus setelah tanggal mulai.');
    expect(update).not.toHaveBeenCalled();
  });

  it('cancels without saving or showing a success notification', () => {
    const close = vi.fn();
    render(<PackageForm onClose={close} />);
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(close).toHaveBeenCalledOnce();
    expect(create).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('loads group links for editing and clears removed links explicitly', () => {
    render(<PackageForm pkg={pkg} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Link grup Telegram')).toHaveValue('https://t.me/+existing');
    fireEvent.change(screen.getByLabelText('Link grup Telegram'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Link grup WhatsApp'), { target: { value: 'https://chat.whatsapp.com/InviteCode' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ telegramGroupUrl: null, whatsappGroupUrl: 'https://chat.whatsapp.com/InviteCode' }), expect.any(Object));
  });
});
