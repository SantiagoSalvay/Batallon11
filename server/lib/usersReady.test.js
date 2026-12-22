const findUnique = vi.fn();
const upsert = vi.fn(async () => ({ id: 1 }));
globalThis.__batallonPrisma = {
  usuario: { findUnique, upsert },
  sesionRefresco: { deleteMany: async () => {} },
};
const { usersReady } = require('./syncUsers');

afterEach(() => vi.unstubAllEnvs());

test('si la base falla se reintenta en el próximo login, y después no se repite', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubEnv('ADMIN_EMAIL', 'Admin@B.com');
  vi.stubEnv('ADMIN_PASSWORD', 'mate-fogon-carpa-rio-82');
  findUnique.mockRejectedValueOnce(new Error('conexión cortada')).mockResolvedValue(null);

  await usersReady();
  expect(upsert).not.toHaveBeenCalled();
  await Promise.all([usersReady(), usersReady()]);
  await usersReady();
  expect(upsert).toHaveBeenCalledTimes(1);
  expect(upsert.mock.calls[0][0].create.email).toBe('admin@b.com');
});
