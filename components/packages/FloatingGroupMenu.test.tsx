import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FloatingGroupMenu from './FloatingGroupMenu';
import type { UserPackageGroup } from '@/lib/packageGroups';

const state = vi.hoisted(() => ({ groups: [] as UserPackageGroup[], failed: false, hook: vi.fn(), refetch: vi.fn(), pathname: '/dashboard', mobile: false }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => state.mobile }));
vi.mock('next/navigation', () => ({ usePathname: () => state.pathname }));
vi.mock('@/hooks/usePackageGroups', () => ({ useUserPackageGroups: (enabled: boolean) => {
  state.hook(enabled);
  return { data: state.groups, isPending: false, isError: state.failed, refetch: state.refetch };
} }));

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  vi.clearAllMocks(); state.failed = false; state.pathname = '/dashboard'; state.mobile = false;
  state.groups = [
    { id: 1, name: 'Paket SKD', telegramGroupUrl: 'https://t.me/+skd', whatsappGroupUrl: 'https://chat.whatsapp.com/SKD' },
    { id: 2, name: 'Paket SKB', telegramGroupUrl: null, whatsappGroupUrl: 'https://chat.whatsapp.com/SKB' },
  ];
});

afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); });

function renderMenu() {
  const result = render(<FloatingGroupMenu />);
  act(() => vi.advanceTimersByTime(3000));
  return result;
}

describe('floating group menu', () => {
  it('can minimize and restore the floating control on desktop', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderMenu();
    await user.click(screen.getByRole('button', { name: 'Minimalkan tombol grup' }));
    const restore = screen.getByRole('button', { name: 'Tampilkan tombol grup' });
    expect(restore).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Gabung Grup' })).toBeNull();
    expect(state.hook).toHaveBeenLastCalledWith(false);
    await user.click(restore);
    expect(screen.getByRole('button', { name: 'Gabung Grup' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Tampilkan tombol grup' })).toBeNull();
  });

  it('always shows the mobile group icon without minimize controls, even after minimizing on desktop', () => {
    sessionStorage.setItem('package-group-menu-minimized', '1');
    state.mobile = true;
    const { rerender } = renderMenu();
    expect(screen.getByRole('button', { name: 'Gabung Grup' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Minimalkan tombol grup' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tampilkan tombol grup' })).toBeNull();
    state.mobile = false;
    rerender(<FloatingGroupMenu />);
    expect(screen.getByRole('button', { name: 'Tampilkan tombol grup' })).toBeInTheDocument();
  });

  it('remembers the minimized state between pages in the same tab', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { rerender } = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Minimalkan tombol grup' }));
    state.pathname = '/profile';
    rerender(<FloatingGroupMenu />);
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole('button', { name: 'Tampilkan tombol grup' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gabung Grup' })).toBeNull();
    expect(state.hook).toHaveBeenLastCalledWith(false);
  });
  it('uses an icon-only trigger and a bottom sheet with group links on mobile', async () => {
    state.mobile = true;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderMenu();
    const trigger = screen.getByRole('button', { name: 'Gabung Grup' });
    expect(trigger.textContent).toBe('');
    await user.click(trigger);
    expect(await screen.findByRole('dialog', { name: 'Gabung Grup' })).toHaveAttribute('data-side', 'bottom');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gabung WhatsApp: Paket SKD' })).toHaveAttribute('href', 'https://chat.whatsapp.com/SKD');
    expect(screen.getByRole('link', { name: 'Gabung Telegram: Paket SKD' })).toHaveAttribute('target', '_blank');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(state.hook).toHaveBeenLastCalledWith(false);
  });

  it('closes an open mobile sheet when changing to the desktop presentation', async () => {
    state.mobile = true;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { rerender } = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Gabung Grup' }));
    expect(await screen.findByRole('dialog', { name: 'Gabung Grup' })).toBeInTheDocument();
    state.mobile = false;
    rerender(<FloatingGroupMenu />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gabung Grup' })).toHaveTextContent('Gabung Grup');
  });
  it('waits three seconds before showing the floating button', () => {
    render(<FloatingGroupMenu />);
    act(() => vi.advanceTimersByTime(2999));
    expect(screen.queryByRole('button', { name: 'Gabung Grup' })).not.toBeInTheDocument();
    expect(state.hook).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('button', { name: 'Gabung Grup' })).toBeInTheDocument();
  });

  it('cancels the pending timer when entering the quiz player', () => {
    const { rerender } = render(<FloatingGroupMenu />);
    state.pathname = '/tryout/attempt-1';
    rerender(<FloatingGroupMenu />);
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByRole('button', { name: 'Gabung Grup' })).not.toBeInTheDocument();
    expect(state.hook).not.toHaveBeenCalled();
  });
  it('hides the floating button and does not fetch groups in the quiz player', () => {
    state.pathname = '/tryout/attempt-1';
    renderMenu();
    expect(screen.queryByRole('button', { name: 'Gabung Grup' })).not.toBeInTheDocument();
    expect(state.hook).not.toHaveBeenCalled();
  });

  it.each(['/tryout', '/tryout/attempt-1/hasil'])('keeps the floating button outside the quiz player: %s', (pathname) => {
    state.pathname = pathname;
    renderMenu();
    expect(screen.getByRole('button', { name: 'Gabung Grup' })).toBeInTheDocument();
  });
  it('loads groups when opened and groups invitation links by package', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderMenu();
    expect(state.hook).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gabung Grup' }));
    expect(state.hook).toHaveBeenLastCalledWith(true);
    expect(await screen.findByRole('menuitem', { name: 'Gabung WhatsApp: Paket SKD' })).toHaveAttribute('href', 'https://chat.whatsapp.com/SKD');
    expect(screen.getByRole('menuitem', { name: 'Gabung Telegram: Paket SKD' })).toHaveAttribute('href', 'https://t.me/+skd');
    expect(screen.getByRole('menuitem', { name: 'Gabung WhatsApp: Paket SKB' })).toHaveAttribute('target', '_blank');
    expect(screen.queryByRole('menuitem', { name: 'Gabung Telegram: Paket SKB' })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Gabung Grup' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows an empty state without exposing any invitation links', async () => {
    state.groups = [];
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderMenu();
    await user.click(screen.getByRole('button', { name: 'Gabung Grup' }));
    expect(await screen.findByRole('menuitem', { name: /Belum ada grup peserta/ })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('menuitem', { name: /Gabung WhatsApp:/ })).not.toBeInTheDocument();
  });
});
