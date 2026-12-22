// El adaptador de Amplify no permite cabeceras en los archivos estáticos: se agregan
// acá, al manifiesto ya generado. Las de /api y /media las pone helmet en server.js.
import assert from 'node:assert';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { PAGES, pageFile } from '../client/src/lib/seoPages.js';

const MANIFEST = '.amplify/deployment-manifest.json';
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const [{ headers }] = JSON.parse(readFileSync('client/vercel.json', 'utf8')).headers;

// Las cabeceras de una ruta pisan a las del servidor: van después de las de cómputo.
const at = manifest.routes.findLastIndex((r) => r.target?.kind === 'compute') + 1;
assert(at > 0 && at < manifest.routes.length, 'el manifiesto del adaptador cambió de forma');

for (const { path } of PAGES) {
  assert(existsSync(`client/dist${pageFile(path)}`), `falta el HTML de ${path}`);
}

manifest.routes.splice(
  at,
  0,
  {
    source: '^/.*$',
    target: { kind: 'headers' },
    headers: {
      ...Object.fromEntries(headers.map(({ key, value }) => [key, value])),
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    },
  },
  // Vite pone un hash en el nombre: nunca cambian de contenido.
  {
    source: '^/assets/.*$',
    target: { kind: 'static', cacheControl: 'public, max-age=31536000, immutable' },
  },
  // Cada página pública tiene su propio HTML, con su título y su canonical.
  ...PAGES.map(({ path }) => ({
    source: path === '/' ? '^/$' : `^${path}/?$`,
    target: { kind: 'rewrite', targetUri: pageFile(path), cacheControl: 'no-cache' },
  })),
  // El resto de las rutas de React Router (sin extensión). spa_fallback de amplify.jsonc no se aplica
  // cuando el build entrega su propio manifiesto.
  {
    source: '^/[^.]*$',
    target: { kind: 'rewrite', targetUri: '/app.html', cacheControl: 'no-cache' },
  }
);

writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
