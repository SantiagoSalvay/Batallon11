const bcrypt = require('bcrypt');

let users;
const usuario = {
  findUnique: vi.fn(async ({ where }) => users.find((u) => u.email === where.email) ?? null),
  upsert: vi.fn(async ({ where, create, update }) => {
    const current = users.find((u) => u.email === where.email);
    if (current) return Object.assign(current, update);
    users.push({ id: users.length + 1, ...create });
    return users.at(-1);
  }),
};
const sesionRefresco = { deleteMany: vi.fn(async () => {}) };
globalThis.__batallonPrisma = { usuario, sesionRefresco };
const { isStrongPassword, syncUsersFromEnv } = require('./syncUsers');

describe('isStrongPassword', () => {
  it('rechaza cortas y las claves predecibles que usaba el proyecto', () => {
    for (const p of ['corta1!', 'Admin123!', 'CoordCaminantes123!', 'CoordRastreadores123!']) {
      expect(isStrongPassword(p)).toBe(false);
    }
  });
  it('acepta una frase larga', () => {
    expect(isStrongPassword('mate-fogon-carpa-rio-82')).toBe(true);
  });
});

describe('encargado de uniformes', () => {
  const COORD_UNIFORMES_PASSWORD = 'aguja-hilo-pañuelo-boton-41';
  const email = 'uniformes@batallon11.com';

  beforeEach(() => {
    users = [];
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('crea la cuenta con su rol y sin etapa, y no la toca si la clave no cambió', async () => {
    await syncUsersFromEnv({ COORD_UNIFORMES_PASSWORD });
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({
      email,
      name: 'Encargado de uniformes',
      role: 'UNIFORMS',
      stageSlug: null,
    });
    expect(await bcrypt.compare(COORD_UNIFORMES_PASSWORD, users[0].password)).toBe(true);

    await syncUsersFromEnv({ COORD_UNIFORMES_PASSWORD });
    expect(usuario.upsert).toHaveBeenCalledTimes(1);
  });

  it('sin variable o con una clave débil no pasa nada', async () => {
    await syncUsersFromEnv({});
    await syncUsersFromEnv({ COORD_UNIFORMES_PASSWORD: 'CoordUniformes123!' });
    expect(usuario.findUnique).not.toHaveBeenCalled();
    expect(users).toEqual([]);
  });

  it('rotar la clave cierra las sesiones', async () => {
    users = [{ id: 7, email, role: 'UNIFORMS', password: await bcrypt.hash('la-clave-anterior-9', 4) }];
    await syncUsersFromEnv({ COORD_UNIFORMES_PASSWORD });
    expect(usuario.upsert.mock.calls[0][0].update.tokenVersion).toEqual({ increment: 1 });
    expect(sesionRefresco.deleteMany).toHaveBeenCalledWith({ where: { userId: 7 } });
  });

  // El mismo criterio que con los coordinadores: esa dirección es del equipo.
  it('si el email ya era de otra cuenta, pasa a ser la del encargado y pierde sus sesiones', async () => {
    users = [{ id: 8, email, role: 'MEMBER', password: await bcrypt.hash('clave-de-otra-persona', 4) }];
    await syncUsersFromEnv({ COORD_UNIFORMES_PASSWORD });
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ id: 8, role: 'UNIFORMS', stageSlug: null });
    expect(sesionRefresco.deleteMany).toHaveBeenCalledWith({ where: { userId: 8 } });
  });
});
