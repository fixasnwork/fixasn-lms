import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReportShareDialog from './ReportShareDialog';
import type { AttemptWithTryout } from '@/hooks/useTryoutQueries';

const { generate, branding } = vi.hoisted(() => ({ generate: vi.fn(), branding: { namaApp: 'Zona ASN Kesehatan' } }));
vi.mock('@/hooks/useTryoutQueries', () => ({ useLogoConfig: () => ({ data: branding, isPending: false }) }));
vi.mock('@/lib/reportShareImage', () => ({ generateReportShareImage: generate }));
const props: AttemptWithTryout = {
  attempt: { id: 'private-id', userId: 'private@example.com', tryoutId: 1, twkScore: 0, tiuScore: 0, tkpScore: 0, totalScore: 0, finishedAt: '2026-12-03T00:00:00Z', answers: {}, raguRagu: {}, createdAt: '', updatedAt: '' },
  tryout: { id: 1, name: 'Tryout 1', type: 'SKD', durationMin: 100, questions: [], isTrial: false, sortOrder: 0, startDate: null, endDate: null, createdAt: '', updatedAt: '' },
};

// Use the actual controlled dialog behavior; only its visual primitives are simplified.
vi.mock('@/components/shadcn/dialog', async () => {
  const React = await import('react');
  const Open = React.createContext<() => void>(() => {});
  const Box = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
  return {
    Dialog: ({ children, onOpenChange }: { children: React.ReactNode; onOpenChange: (open: boolean) => void }) => <Open.Provider value={() => onOpenChange(true)}>{children}</Open.Provider>,
    DialogTrigger: ({ children }: { children: React.ReactNode }) => { const open = React.useContext(Open); return <button onClick={open}>{children}</button>; },
    DialogContent: Box, DialogHeader: Box,
    DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
    DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  generate.mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = vi.fn().mockReturnValue('blob:report-preview');
    static revokeObjectURL = vi.fn();
  });
  Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function openDialog() {
  render(<ReportShareDialog {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Bagikan Hasil' }));
  await screen.findByAltText('Kartu hasil Tryout 1, skor 0');
}

describe('ReportShareDialog', () => {
  it('prepares a PNG preview and offers a truthful fallback when file sharing is unavailable', async () => {
    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Bagikan gambar' }));
    expect(screen.getByRole('status')).toHaveTextContent('belum mendukung berbagi gambar langsung');
    expect(screen.getByRole('button', { name: 'Unduh PNG' })).toBeEnabled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('shares the already prepared image without the private report URL and silently handles cancellation', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'));
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: vi.fn().mockReturnValue(true) });
    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Bagikan gambar' }));
    expect(share).toHaveBeenCalledWith({ files: [expect.any(File)], title: 'Hasil Tryout 1' });
    expect(share.mock.calls[0][0].files[0].type).toBe('image/png');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Bagikan gambar' })).toBeEnabled());
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('uses the story format and releases its preview URL on unmount', async () => {
    await openDialog();
    expect(generate).toHaveBeenLastCalledWith(expect.any(Object), 'story');
    cleanup();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:report-preview');
  });
});
