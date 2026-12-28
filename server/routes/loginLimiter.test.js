const express = require('express');

globalThis.__batallonPrisma = {};

let server;
let base;

beforeAll(async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json(), require('./auth'));
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());

const attempt = async (ip, email = 'ana@example.com') =>
  (
    await fetch(`${base}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
      body: JSON.stringify({ email }),
    })
  ).status;

test('login: cambiar de IPv6 dentro de la misma red no da intentos nuevos', async () => {
  for (let i = 1; i <= 10; i += 1) expect(await attempt(`2001:db8:1:1::${i}`)).toBe(400);
  expect(await attempt('2001:db8:1:2::1')).toBe(429);
  expect(await attempt('2001:db8:2:1::1')).toBe(400);
  expect(await attempt('2001:db8:1:1::1', 'otra@example.com')).toBe(400);
}, 15_000);
