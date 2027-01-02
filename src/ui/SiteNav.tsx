import { syncStatus } from './Account';
import { Brand } from './Brand';
import { useSync, useTheme } from './hooks';
import { ROUTE_TITLES, hrefOf, isExercise, type Route } from './route';
import { otherTheme, setTheme, type Theme } from './theme';

const PAGES: Route[] = ['exercises', 'progress', 'mic', 'about'];

/**
 * The navigation at the top of every page outside a round: the logo, the pages,
 * the theme button, and the account with its sync status.
 */
export function SiteNav({ current }: { current: Route }) {
  const syncState = useSync();
  const theme = useTheme();
  const now = Date.now();
  const status = syncStatus(syncState, now);
  // Short form of the sync status; the full sentence is the tooltip and is on the account page.
  let account: { text: string; tone: 'ok' | 'off' | 'none' };
  if (!syncState.available) account = { text: 'Local only', tone: 'none' };
  else if (!syncState.user) account = { text: 'Sign in', tone: 'none' };
  else if (syncState.phase === 'syncing') account = { text: 'Syncing…', tone: 'ok' };
  else if (status.tone === 'off') account = { text: 'Sync off', tone: 'off' };
  else account = { text: 'Synced', tone: 'ok' };

  // The exercises and the round summary have no entry of their own; they belong to Exercises.
  const marked = current === 'round' || isExercise(current) ? 'exercises' : current;

  return (
    <header className="site-nav">
      <Brand />
      <nav className="nav-links" aria-label="Pages">
        {PAGES.map((page) => (
          <a key={page} href={hrefOf(page)} className={marked === page ? 'nav-link nav-on' : 'nav-link'} aria-current={current === page ? 'page' : undefined}>
            {ROUTE_TITLES[page]}
          </a>
        ))}
      </nav>
      <button className="stat nav-theme" onClick={() => setTheme(otherTheme(theme))} title={`Switch to the ${otherTheme(theme)} theme`}>
        <span className="stat-label">Theme</span>
        <b>
          <ThemeIcon theme={theme} />
          {theme === 'light' ? 'Light' : 'Dark'}
        </b>
      </button>
      <a
        href={hrefOf('account')}
        className={current === 'account' ? 'stat nav-account nav-on' : 'stat nav-account'}
        aria-current={current === 'account' ? 'page' : undefined}
        title={status.text}
      >
        <span className="stat-label">Account</span>
        <b className={`sync-${account.tone}`} role="status">
          {account.tone !== 'none' && <i aria-hidden="true" />}
          {account.text}
        </b>
      </a>
    </header>
  );
}

function ThemeIcon({ theme }: { theme: Theme }) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {theme === 'light' ? (
        <>
          <circle cx="8" cy="8" r="3" />
          <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1.1 1.1M11.9 11.9 13 13M3 13l1.1-1.1M11.9 4.1 13 3" />
        </>
      ) : (
        <path d="M13.5 9.8A6 6 0 0 1 6.2 2.5a6 6 0 1 0 7.3 7.3Z" />
      )}
    </svg>
  );
}
