import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/lilita-one/latin.css';
import '@fontsource/lilita-one/latin-ext.css';
import '@fontsource-variable/nunito/wght.css';
import { App } from './app/App';
import { loadPhotoLibrary } from './services/photoLibrary';
import './styles/global.css';
import './styles/theme.css';

/** The bundled fonts are local and load in milliseconds; waiting for them avoids a first frame
 *  laid out with the wider fallback font. Never waits longer than 1.5 s. */
function fontsReady(): Promise<unknown> {
  if (!('fonts' in document)) return Promise.resolve();
  const loads = ['1em "Lilita One"', '1em "Nunito Variable"', '900 1em "Nunito Variable"'].map(
    (font) => document.fonts.load(font, 'ÁáŐőŰű').catch(() => undefined),
  );
  const timeout = new Promise((resolve) => window.setTimeout(resolve, 1500));
  return Promise.race([Promise.all(loads), timeout]);
}

// Family photos are registered before the first frame, so a resumed round can show them at once.
void Promise.all([loadPhotoLibrary(), fontsReady()]).then(([photoLibrary]) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App photoLibrary={photoLibrary} />
    </StrictMode>,
  );
});
