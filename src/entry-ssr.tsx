import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { AppShell } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';

/**
 * Renders the single canonical Homepage React tree into static HTML during
 * build-time prerendering so initial HTML and interactive hydration match 1:1.
 */
export function renderHomeHtml(): string {
  return renderToString(
    <StrictMode>
      <ErrorBoundary>
        <StaticRouter location="/" basename={import.meta.env.BASE_URL}>
          <AppShell />
        </StaticRouter>
      </ErrorBoundary>
    </StrictMode>,
  );
}
