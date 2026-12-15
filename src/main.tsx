import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { useSprache } from './i18n';
import './styles/schriften.css';
import './styles/global.css';

/** Beim Sprachwechsel baut sich die App einmal neu auf, damit auch Datums- und Zahlenformate überall neu gerechnet werden. */
function Wurzel() {
  const sprache = useSprache((s) => s.sprache);
  useEffect(() => {
    document.documentElement.lang = sprache;
  }, [sprache]);
  return <App key={sprache} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Wurzel />
  </StrictMode>,
);
