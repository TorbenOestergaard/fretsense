import { describe, expect, it, vi } from 'vitest';
import { countVisit } from './visits';

const backend = (signedIn: boolean, count = async () => {}) => ({
  currentUser: () => (signedIn ? { id: 'a', email: null } : null),
  countVisit: vi.fn(count),
});

describe('countVisit', () => {
  it('counts a signed-out visit to the published site', () => {
    const b = backend(false);
    countVisit(b, true);
    expect(b.countVisit).toHaveBeenCalledTimes(1);
  });

  it('does not count signed-in visits or local runs', () => {
    const signedIn = backend(true);
    countVisit(signedIn, true);
    expect(signedIn.countVisit).not.toHaveBeenCalled();
    const local = backend(false);
    countVisit(local, false);
    expect(local.countVisit).not.toHaveBeenCalled();
  });

  it('ignores a missing or failing backend', async () => {
    countVisit(null, true);
    countVisit(backend(false, async () => Promise.reject(new Error('paused'))), true);
    await new Promise((done) => setTimeout(done));
  });
});
