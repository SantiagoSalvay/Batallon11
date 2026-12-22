/** Mensaje para quien intenta entrar al panel, según lo que respondió la API. */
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
      : 'El email o la contraseña no son correctos.';
  }
  if (status === 400) return 'Revisá el email: no tiene un formato válido.';
  if (status === 403) return 'La página venció. Recargala y volvé a ingresar.';
  return 'El servidor tuvo un problema. Probá de nuevo en un minuto.';
}
