import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Generates a GitHub Pages-compatible 404.html in the build output directory
 * that preserves the requested route and query string and redirects to the
 * configured Vite base path so BrowserRouter works on direct URL access.
 */
function githubPagesSpaFallbackPlugin(): Plugin {
  let resolvedBase = '/';
  let outDir = 'dist';

  return {
    name: 'github-pages-spa-fallback',
    configResolved(config) {
      resolvedBase = config.base.endsWith('/') ? config.base : `${config.base}/`;
      outDir = config.build.outDir;
    },
    closeBundle() {
      const targetDir = path.resolve(process.cwd(), outDir);
      if (!fs.existsSync(targetDir)) return;

      const segmentsToKeep = resolvedBase === '/' ? 0 : resolvedBase.split('/').filter(Boolean).length;
      const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="robots" content="noindex, follow" />
    <title>Redirecting — Opportunity Finder</title>
    <script>
      (function () {
        var pathSegmentsToKeep = ${segmentsToKeep};
        var l = window.location;
        l.replace(
          l.protocol + '//' + l.hostname + (l.port ? ':' + l.port : '') +
          l.pathname.split('/').slice(0, 1 + pathSegmentsToKeep).join('/') + '/?/' +
          l.pathname.slice(1).split('/').slice(pathSegmentsToKeep).join('/').replace(/&/g, '~and~') +
          (l.search ? '&' + l.search.slice(1).replace(/&/g, '~and~') : '') +
          l.hash
        );
      })();
    </script>
  </head>
  <body></body>
</html>
`;
      fs.writeFileSync(path.join(targetDir, '404.html'), html, 'utf-8');
    },
  };
}

// Serve from root '/' for custom domain https://opportunityfinder.tech
let rawBase = (process.env.VITE_BASE_PATH || '/').trim().replace(/\/+/g, '/');
if (!rawBase || rawBase === '/') {
  rawBase = '/';
} else {
  if (!rawBase.startsWith('/')) rawBase = `/${rawBase}`;
  if (!rawBase.endsWith('/')) rawBase = `${rawBase}/`;
}

export default defineConfig(({ isSsrBuild }) => ({
  base: rawBase,
  plugins: [
    react(),
    tailwindcss(),
    ...(isSsrBuild ? [] : [githubPagesSpaFallbackPlugin()]),
  ],
  server: {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  },
  preview: {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: isSsrBuild
      ? undefined
      : {
          output: {
            manualChunks(id) {
              if (id.includes('node_modules')) {
                if (id.includes('lucide-react')) return 'vendor-icons';
                if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) {
                  return 'vendor-react';
                }
              }
              if (id.includes('src/data/companies.json')) {
                return 'companies-data';
              }
              return undefined;
            },
          },
        },
  },
}));
