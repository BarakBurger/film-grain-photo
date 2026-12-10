import { useEffect, useState } from 'react';
import { ImageCleaner } from './components/ImageCleaner.jsx';
import { ApertureIcon, MoonIcon, SunIcon } from './components/Icons.jsx';

const STORE_KEY = 'film-grain-theme';

function readStoredTheme() {
  try {
    const kept = localStorage.getItem(STORE_KEY);
    return kept === 'light' || kept === 'dark' ? kept : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function App() {
  const [theme, setTheme] = useState(() => readStoredTheme() ?? systemTheme());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORE_KEY, theme);
    } catch {
      /* A private window may refuse storage. The page works either way. */
    }
  }, [theme]);

  return (
    <>
      <header className="top">
        <div className="top__brand">
          <ApertureIcon className="top__mark" width={26} height={26} />
          <div>
            <h1 className="top__name">Film Grain</h1>
            <p className="top__line">Gives a too clean picture the finish of a real camera photo</p>
          </div>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-pressed={theme === 'light'}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          <span className="visually-hidden">
            {theme === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme'}
          </span>
        </button>
      </header>

      <main id="main">
        <ImageCleaner />
      </main>

      <footer className="foot">
        <p>
          Everything happens on this page. Your photo is never sent anywhere, there is no account
          and there are no ads.
        </p>
        <p>
          A free tool by <a href="https://cmein.com">CMeIn</a>.
        </p>
      </footer>
    </>
  );
}
