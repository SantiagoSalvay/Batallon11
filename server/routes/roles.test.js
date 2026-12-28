const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cookieParser = require('cookie-parser');

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.TOTP_ENCRYPTION_KEY = 'k'.repeat(40);

const { signAccessToken } = require('../utils/tokens');
const { publicIdOf } = require('../testing/publicIds');

const manager = {
  id: 4,
  publicId: publicIdOf(4),
  role: 'UNIFORMS',
  name: 'Encargado de uniformes',
  email: 'uniformes@example.com',
  stageSlug: null,
  tokenVersion: 0,
};
// Los demás modelos no existen: si un rechazo llegara a un controlador, daría 500 y no 403.
globalThis.__batallonPrisma = {
  usuario: { findUnique: async ({ where }) => (where.publicId === manager.publicId ? manager : null) },
  jtiAccesoRevocado: { findUnique: async () => null },
};

// Una ruta nueva que no esté en estas dos listas tiene que responder 401 y 403.
const PUBLIC = [
  'GET /api/posts/',
  'GET /api/posts/:id',
  'GET /api/events/',
  'GET /api/events/:id',
  'GET /api/gallery/',
  'GET /api/stages/',
  'GET /api/stages/:slug',
  'GET /api/stages/:slug/posts',
  'GET /api/stages/:slug/gallery',
  'GET /api/stage-gallery/',
  'GET /api/stage-gallery/mixed',
  'GET /api/auth/prepare',
  'POST /api/auth/callback',
  'POST /api/auth/login',
  'POST /api/auth/register',
  'POST /api/auth/refresh',
  'POST /api/auth/logout',
  'GET /api/auth/google/status',
  'POST /api/auth/google/start',
  'GET /api/auth/google/callback',
];
const OWN = ['GET /api/auth/me', 'GET /api/uniforms/settings', 'PUT /api/uniforms/settings'];

// server.js abre el puerto al cargarlo, así que lo que monta se lee de su texto.
const source = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
const files = Object.fromEntries(
  [...source.matchAll(/const (\w+) = require\('\.\/routes\/(\w+)'\)/g)].map(([, name, file]) => [name, file])
);
const mounts = [...source.matchAll(/app\.use\('(\/api\/[\w-]+)', (\w+)\)/g)].map(([, prefix, name]) => [
  prefix,
  files[name],
]);
const routers = mounts.map(([prefix, file]) => [prefix, require(`./${file}`)]);
const routes = routers.flatMap(([prefix, router]) =>
  router.stack
    .filter((layer) => layer.route)
    .flatMap(({ route }) => Object.keys(route.methods).map((m) => `${m.toUpperCase()} ${prefix}${route.path}`))
);
const guarded = routes.filter((route) => !PUBLIC.includes(route));

let server;
let base;

function call(route, signedIn) {
  const [method, url] = route.split(' ');
  return fetch(base + url.replace(/:\w+/g, publicIdOf(1)), {
    method,
    headers: signedIn
      ? { Cookie: `b11_access=${signAccessToken({ publicId: manager.publicId, tokenVersion: 0 }, 'j4')}` }
      : {},
  });
}

beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = express();
  app.use(cookieParser(), express.json());
  for (const [prefix, router] of routers) app.use(prefix, router);
  app.use(require('../middleware/errorHandler'));
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());

test('se recorren todas: cada archivo de rutas, sin rutas sueltas ni routers anidados', () => {
  const onDisk = fs
    .readdirSync(__dirname)
    .filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'))
    .map((f) => f.slice(0, -3));
  expect(mounts.map(([, file]) => file).sort()).toEqual(onDisk.sort());
  expect([...source.matchAll(/app\.(?:get|post|put|patch|delete|all)\(\s*'(\/api[^']*)'/g)].map((m) => m[1])).toEqual([
    '/api/health',
  ]);
  expect(routers.flatMap(([, r]) => r.stack.filter((l) => !l.route && l.handle.stack))).toEqual([]);
});

test.each(guarded)('sin sesión: 401 en %s', async (route) => {
  expect((await call(route, false)).status).toBe(401);
});

test.each(guarded.filter((route) => !OWN.includes(route)))('encargado de uniformes: 403 en %s', async (route) => {
  expect((await call(route, true)).status).toBe(403);
});

// Acá la base falsa no tiene datos: alcanza con que el rol no lo frene.
test.each(routes.filter((route) => OWN.includes(route) || (PUBLIC.includes(route) && !route.includes('/auth/'))))(
  'encargado de uniformes: puede %s',
  async (route) => {
    expect([401, 403]).not.toContain((await call(route, true)).status);
  }
);
