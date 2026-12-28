/** Mensaje para quien intenta iniciar sesión, según lo que respondió la API. */
export function loginErrorMessage(err, withCode = false) {
  const { status, headers } = err.response || {};
  if (!status) return 'No hay conexión con el servidor. Revisá tu internet y probá de nuevo.';
  if (status === 429) {
    const minutes = Math.ceil(Number(headers?.['retry-after']) / 60);
    const wait = minutes > 1 ? `${minutes} minutos` : 'un minuto';
    return `Demasiados intentos. Esperá ${wait} y volvé a probar.`;
  }
  if (status === 401) {
    return withCode
      ? 'El código no es válido o ya venció. Esperá el siguiente y revisá también la contraseña.'
      : 'El email o la contraseña no son correctos. Tocá "Mostrar" para ver lo que escribiste y corregilo.';
  }
  if (status === 400) return 'Revisá el email: no tiene un formato válido.';
  if (status === 403) return 'La página venció. Recargala y volvé a ingresar.';
  if (status === 409) return 'No pudimos completar el envío. Tocá el botón otra vez.';
  return 'El servidor tuvo un problema. Probá de nuevo en un minuto.';
}

/** Avisos de ?google= al volver de Google sin poder entrar. Un valor desconocido no muestra nada. */
export const GOOGLE_LOGIN_MESSAGES = {
  cerrado: 'El registro todavía no está abierto. Si ya tenés cuenta, ingresá con tu email y tu contraseña.',
  'cuenta-existente':
    'Ya hay una cuenta con ese email. Ingresá con tu contraseña y después vinculá Google desde “Mi familia”. Si no tenés la contraseña, comunicate con el batallón.',
  equipo: 'Las cuentas del equipo no entran con Google. Ingresá con tu email y tu contraseña.',
  error: 'No pudimos ingresar con Google. Probá otra vez o usá tu email y tu contraseña.',
};
