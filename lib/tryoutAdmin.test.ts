import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validateTryoutIdentity } from './tryoutAdmin';

const db = vi.hoisted(() => ({ position: { findUnique: vi.fn() } }));
vi.mock('@/lib/prisma', () => ({ default: db }));
beforeEach(() => vi.resetAllMocks());

describe('tryout type and position', () => {
  it('keeps SKD independent of positions', async () => {
    expect(await validateTryoutIdentity('SKD', null)).toBeNull();
    expect(await validateTryoutIdentity('SKD', 1)).not.toBeNull();
    expect(db.position.findUnique).not.toHaveBeenCalled();
  });
  it('requires an active position for new SKB tryouts', async () => {
    expect(await validateTryoutIdentity('SKB', null)).not.toBeNull();
    db.position.findUnique.mockResolvedValue({ isActive: true });
    expect(await validateTryoutIdentity('SKB', 1)).toBeNull();
    db.position.findUnique.mockResolvedValue({ isActive: false });
    expect(await validateTryoutIdentity('SKB', 1)).not.toBeNull();
  });
  it('preserves an existing inactive position while rejecting a switch to another inactive position', async () => {
    db.position.findUnique.mockResolvedValue({ isActive: false });
    expect(await validateTryoutIdentity('SKB', 1, 1)).toBeNull();
    expect(await validateTryoutIdentity('SKB', 2, 1)).not.toBeNull();
  });
});
