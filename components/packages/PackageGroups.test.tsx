import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PackageGroups from './PackageGroups';
import type { PackageGroupsResponse } from '@/lib/packageGroups';

const state = vi.hoisted(() => ({ data: { hasAccess: false, telegramGroupUrl: null, whatsappGroupUrl: null } as PackageGroupsResponse }));
vi.mock('@/hooks/usePackageGroups', () => ({ usePackageGroups: () => ({ data: state.data, isPending: false, isError: false }) }));
beforeEach(() => { state.data = { hasAccess: false, telegramGroupUrl: null, whatsappGroupUrl: null }; });
describe('package group buttons', () => {
  it('shows no invitation without access', () => {
    render(<PackageGroups packageId={7} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('opens configured groups in a new tab for members', () => {
    state.data = { hasAccess: true, telegramGroupUrl: 'https://t.me/+invite', whatsappGroupUrl: 'https://chat.whatsapp.com/Invite' };
    render(<PackageGroups packageId={7} />);
    expect(screen.getByRole('link', { name: 'Gabung Telegram' })).toHaveAttribute('href', state.data.telegramGroupUrl);
    expect(screen.getByRole('link', { name: 'Gabung WhatsApp' })).toHaveAttribute('href', state.data.whatsappGroupUrl);
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});
