import { useSync } from './hooks';
import { hrefOf } from './route';

export const REPO_URL = 'https://github.com/TorbenOestergaard/fretsense';
const PAGES_PRIVACY_URL = 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection';

const outside = { target: '_blank', rel: 'noopener noreferrer' } as const;

export function About() {
  const sync = useSync();
  return (
    <main className="page-body">
      <section className="panel prose">
        <h1>About Neckwhere</h1>
        <p>
          Neckwhere is a fretboard memorisation trainer that listens to your guitar. It asks for a note, you play it on the real instrument, and the
          microphone checks it, with no cable or audio interface. It covers standard tuning, from the open strings to fret 12 (fret 15 for
          scale positions).
        </p>
        <ul className="tips">
          <li>
            <b>String sweep:</b> find one note on every string.
          </li>
          <li>
            <b>Note finder:</b> find a given note on a given string. The notes you are slow on or miss come back more often.
          </li>
          <li>
            <b>Scale positions:</b> play the same short phrase, or single degrees, in each of the five positions of a scale.
          </li>
        </ul>
        <p>
          Each exercise keeps its own statistics, which you can follow on the <a href={hrefOf('progress')}>Progress</a> page. Prompts can also be spoken, so
          you can keep your eyes on the fretboard.
        </p>
      </section>

      {sync.available && (
        <section className="panel prose">
          <h2>Optional account</h2>
          <p>
            You can use everything without an account. If you <a href={hrefOf('account')}>create one</a>, your progress is saved on a server as well, so it
            follows you between browsers and computers.
          </p>
          <ul className="tips">
            <li>The server is in the EU ({sync.label}).</li>
            <li>It holds your email address, a hashed password, your practice record and your exercise settings.</li>
            <li>They are used only to sign you in and sync your progress. They are not used for anything else.</li>
            <li>
              You can delete the synced progress at any time on the <a href={hrefOf('account')}>Account</a> page.
            </li>
          </ul>
        </section>
      )}

      <section className="panel prose">
        <h2>Privacy</h2>
        <ul className="tips">
          <li>
            Your progress and settings are stored in this browser. {sync.available ? 'Without an account they stay there.' : 'They stay there.'} You can save
            them to a backup file on the <a href={hrefOf('progress')}>Progress</a> page.
          </li>
          <li>The microphone sound is analysed on your own device. It is not recorded and not sent anywhere.</li>
          {sync.available && (
            <li>
              Visits are counted as one number per day, only to see whether the site is used. When you are not signed in, opening the site sends “one
              visit” to the server ({sync.label}). Nothing about you is saved with it, nothing is stored on your device for it, and nothing saved there is
              sent. As with any request, the server receives your IP address and browser type.
            </li>
          )}
          <li>No cookies, no tracking, no ads, no third-party scripts.</li>
          <li>
            The site is hosted on GitHub Pages. GitHub{' '}
            <a href={PAGES_PRIVACY_URL} {...outside}>
              logs visitors’ IP addresses
            </a>{' '}
            for security purposes.
          </li>
        </ul>
      </section>

      <section className="panel prose">
        <h2>Version, source and feedback</h2>
        <p>
          Version <b>{__APP_VERSION__}</b>
          {__APP_COMMIT__ && (
            <>
              , commit{' '}
              <a href={`${REPO_URL}/commit/${__APP_COMMIT__}`} {...outside}>
                {__APP_COMMIT__}
              </a>
            </>
          )}
          .
        </p>
        <p>
          The source code is on GitHub:{' '}
          <a href={REPO_URL} {...outside}>
            TorbenOestergaard/fretsense
          </a>
          , under the MIT licence.
        </p>
        <p>
          Found a bug, or have an idea? Open an issue in the{' '}
          <a href={`${REPO_URL}/issues`} {...outside}>
            repository’s issues
          </a>
          .
        </p>
      </section>
    </main>
  );
}
