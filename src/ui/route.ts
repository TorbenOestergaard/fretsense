// Addresses of the pages. They live in the hash (`#/progress`), so the static site needs no
// server rewrite under /fretsense/ and the query string (`?debug`) is left alone.

import { MODES, MODE_TITLES, type Mode } from '../game/progress';

/** Every exercise has a page of its own, named after its mode. */
export type Route = 'exercises' | Mode | 'progress' | 'mic' | 'about' | 'account' | 'round';

const PATHS: Record<Route, string> = {
  exercises: '',
  sweep: 'string-sweep',
  notes: 'note-finder',
  positions: 'scale-positions',
  progress: 'progress',
  mic: 'mic',
  about: 'about',
  account: 'account',
  round: 'round',
};

export const ROUTE_TITLES: Record<Route, string> = {
  ...MODE_TITLES,
  exercises: 'Exercises',
  progress: 'Progress',
  mic: 'Mic & tuner',
  about: 'About',
  account: 'Account and sync',
  round: 'Round',
};

export const isExercise = (route: Route): route is Mode => (MODES as Route[]).includes(route);

/** The value for a link's `href`. Relative, so the path and `?debug` stay as they are. */
export const hrefOf = (route: Route): string => `#/${PATHS[route]}`;

/** The page a hash points at, or null when it is not one of ours. No hash is the Exercises page. */
export function parseRoute(hash: string): Route | null {
  const path = hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  const found = (Object.keys(PATHS) as Route[]).find((r) => PATHS[r] === path);
  return found ?? null;
}
