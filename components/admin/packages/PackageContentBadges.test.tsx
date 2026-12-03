import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PackageContentBadges from './PackageContentBadges';

describe('PackageContentBadges', () => {
  it('shows a mixed package label and every linked SKB position', () => {
    render(<PackageContentBadges pending={false} summary={{ types: ['SKD', 'SKB'], positions: [{ id: 1, name: 'Perawat' }, { id: 2, name: 'Analis' }], hasUnassignedPosition: false }} />);
    expect(screen.getByText('SKD + SKB')).toBeInTheDocument();
    expect(screen.getByText('Perawat')).toBeInTheDocument();
    expect(screen.getByText('Analis')).toBeInTheDocument();
  });

  it('does not label video-only or empty packages as SKD', () => {
    const { container } = render(<PackageContentBadges pending={false} summary={{ types: [], positions: [], hasUnassignedPosition: false }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('distinguishes missing content data from an empty package', () => {
    render(<PackageContentBadges pending={false} />);
    expect(screen.getByText('Jenis konten belum tersedia.')).toBeInTheDocument();
  });
});
