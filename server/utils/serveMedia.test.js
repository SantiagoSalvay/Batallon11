const { Readable } = require('node:stream');
const express = require('express');
const { S3Client } = require('@aws-sdk/client-s3');
const { serveMedia } = require('./storage');

let server;
let base;
let send;

beforeAll(async () => {
  vi.stubEnv('BUCKET_NAME', 'fotos');
  vi.stubEnv('BUCKET_REGION', 'us-east-1');
  send = vi
    .spyOn(S3Client.prototype, 'send')
    .mockImplementation(async () => ({ ContentLength: 4, Body: Readable.from([Buffer.from('foto')]) }));
  const app = express();
  app.get('/media/*key', serveMedia);
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}/media/`;
});
afterAll(() => {
  server.close();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test('/media entrega la foto de la key completa', async () => {
  const key = `Galerias/HyP/${'a'.repeat(32)}.webp`;
  const res = await fetch(base + key);
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toBe('image/webp');
  expect(await res.text()).toBe('foto');
  expect(send.mock.calls[0][0].input).toEqual({ Bucket: 'fotos', Key: key });
});

test.each(['x', '', 'otra/carpeta/dni.webp', `Galerias/..%2FHyP/${'a'.repeat(32)}.webp`])(
  '/media no lee otra cosa del bucket: %s',
  async (key) => {
    send.mockClear();
    expect((await fetch(base + key)).status).toBe(404);
    expect(send).not.toHaveBeenCalled();
  }
);
