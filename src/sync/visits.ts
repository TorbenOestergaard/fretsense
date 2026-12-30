import type { SyncBackend } from './types';

// Counts visits as one number per day, to see whether anyone uses the site. The request says
// only "one visit": nothing is stored on the device for it and nothing saved there is sent
// (the app only checks whether someone is signed in), so visitors cannot be told apart. Keep it that way: adding an id, the referrer, the screen size or
// similar would need the visitor's consent first.

/** Counts one page load, unless someone is signed in or the app runs locally. */
export function countVisit(
  backend: Pick<SyncBackend, 'currentUser' | 'countVisit'> | null,
  published = import.meta.env.PROD && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname),
): void {
  if (!backend || !published || backend.currentUser()) return;
  // Paused, offline or not set up: the visit is simply not counted.
  backend.countVisit().catch(() => {});
}
