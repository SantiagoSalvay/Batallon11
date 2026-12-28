// Lo que muestra la tabla de /cookies. Si cambia server/config/cookies.js o algo que se guarda
// en el navegador, hay que cambiarlo también acá.
const OWN = 'Este sitio';
const STORAGE = 'Guardado en el navegador';
const UNTIL_DELETED = 'Hasta que borres los datos del navegador';

export const COOKIES = [
  {
    name: 'b11_access',
    kind: 'Cookie',
    owner: OWN,
    purpose: 'Reconocerte mientras tenés la sesión iniciada.',
    duration: '15 minutos; se renueva mientras usás el sitio',
  },
  {
    name: 'b11_refresh',
    kind: 'Cookie',
    owner: OWN,
    purpose: 'Mantener la sesión iniciada sin pedirte la contraseña a cada rato.',
    duration: '7 días desde la última renovación',
  },
  {
    name: 'b11_csrf',
    kind: 'Cookie',
    owner: OWN,
    purpose: 'Seguridad: comprobar que los formularios se envían desde este sitio.',
    duration: '24 horas',
  },
  {
    name: 'b11_callback',
    kind: 'Cookie',
    owner: OWN,
    purpose: 'Recordar a qué página volver después de entrar. Aparece al abrir "Entrar" o "Registrarse".',
    duration: 'Hasta 30 minutos. Se borra antes si entrás con tu contraseña o te registrás',
  },
  {
    name: 'b11_google',
    kind: 'Cookie',
    owner: OWN,
    purpose:
      'Que la ida y vuelta con Google sea segura y recordar a qué página volver. Solo aparece si tocás el botón de Google.',
    duration: '10 minutos, o hasta que volvés de Google',
  },
  {
    name: 'batallon11-dark-mode',
    kind: STORAGE,
    owner: OWN,
    purpose: 'Recordar si ves el sitio en modo claro u oscuro.',
    duration: UNTIL_DELETED,
  },
  {
    name: 'batallon11-sesion',
    kind: STORAGE,
    owner: OWN,
    purpose: 'Saber si puede haber una sesión iniciada. No guarda datos tuyos.',
    duration: 'Hasta que cerrás la sesión o vence',
  },
  {
    name: 'batallon11-cookies',
    kind: STORAGE,
    owner: OWN,
    purpose: 'Recordar qué elegiste en el aviso de cookies y cuándo.',
    duration: 'Vale 12 meses; después te volvemos a preguntar',
  },
  {
    name: 'Las que use el mapa de Google',
    kind: 'Cookies de terceros',
    owner: 'Google',
    purpose: 'Mostrar el mapa. Solo pueden aparecer si aceptás el contenido externo.',
    duration: 'La define Google',
  },
];
