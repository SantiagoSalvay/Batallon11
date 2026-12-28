const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');

const COORDINATORS = [
  ['horneros@batallon11.com', 'horneros-pichones', 'Coord. Horneros y Pichones', 'COORD_HORNEROS_PASSWORD'],
  ['caminantes@batallon11.com', 'caminantes-chispistas', 'Coord. Caminantes y Chispistas', 'COORD_CAMINANTES_PASSWORD'],
  ['pioneros@batallon11.com', 'pioneros-fuegos', 'Coord. Pioneros y Fuegos', 'COORD_PIONEROS_PASSWORD'],
  ['rastreadores@batallon11.com', 'rastreadores', 'Coord. Rastreadores', 'COORD_RASTREADORES_PASSWORD'],
  ['baqueanos@batallon11.com', 'baqueanos', 'Coord. Baqueanos', 'COORD_BAQUEANOS_PASSWORD'],
  ['soles@batallon11.com', 'soles', 'Coord. Soles', 'COORD_SOLES_PASSWORD'],
];

/** Las claves viejas (Admin123!, CoordSoles123!) son adivinables y hubo una publicada en el repo. */
function isStrongPassword(password) {
  return password.length >= 12 && !/^(admin|coord).*123!?$/i.test(password);
}

/**
 * Crea o actualiza los usuarios cuya contraseña esté en las variables de entorno.
 * No hay pantalla de usuarios: para rotar una clave se cambia la variable y se
 * despliega. Si la clave cambió, se cierran las sesiones abiertas del usuario.
 */
async function syncUsersFromEnv(env = process.env) {
  const accounts = [
    { email: env.ADMIN_EMAIL, name: 'Administrador', role: 'ADMIN', stageSlug: null, key: 'ADMIN_PASSWORD' },
    ...COORDINATORS.map(([email, stageSlug, name, key]) => ({
      email, name, role: 'COORDINATOR', stageSlug, key,
    })),
    {
      email: 'uniformes@batallon11.com',
      name: 'Encargado de uniformes',
      role: 'UNIFORMS',
      stageSlug: null,
      key: 'COORD_UNIFORMES_PASSWORD',
    },
  ];

  for (const { key, email: rawEmail, ...data } of accounts) {
    const password = env[key]?.trim();
    const email = rawEmail?.trim().toLowerCase();
    if (!password || !email) continue;
    if (!isStrongPassword(password)) {
      // eslint-disable-next-line no-console
      console.warn(`[usuarios] ${key} es débil (mínimo 12 caracteres, no predecible): se ignora.`);
      continue;
    }

    const current = await prisma.usuario.findUnique({ where: { email } });
    if (current && (await bcrypt.compare(password, current.password))) continue;

    const hash = await bcrypt.hash(password, 10);
    const user = await prisma.usuario.upsert({
      where: { email },
      create: { email, password: hash, ...data },
      update: { password: hash, tokenVersion: { increment: 1 }, ...data },
    });
    // tokenVersion no alcanza: un refresh token vigente emitiría un access con la versión nueva.
    await prisma.sesionRefresco.deleteMany({ where: { userId: user.id } });
    // eslint-disable-next-line no-console
    console.log(`[usuarios] ${key}: usuario ${current ? 'actualizado' : 'creado'}.`);
  }
}

let syncing;

/**
 * Espera a que los usuarios estén creados. En Amplify el proceso se congela al
 * terminar una respuesta, así que el trabajo del arranque puede quedar a medias:
 * el login lo espera. Si falló, el próximo login lo vuelve a intentar.
 */
function usersReady() {
  syncing ??= syncUsersFromEnv().catch((err) => {
    syncing = undefined;
    // eslint-disable-next-line no-console
    console.error('[usuarios] error al sincronizar:', err.message);
  });
  return syncing;
}

module.exports = { syncUsersFromEnv, usersReady, isStrongPassword };
