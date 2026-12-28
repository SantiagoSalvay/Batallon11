import { loginErrorMessage } from './loginError.js';

export const MIN_BIRTH_DATE = '1900-01-01';

/** Hoy en Córdoba como "YYYY-MM-DD": la misma cuenta que hace el servidor, sin importar el huso del equipo. */
export function todayInCordoba(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Cordoba' }).format(now);
}

function isValidBirthDate(value, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < MIN_BIRTH_DATE || value > today) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // El 30 de febrero se corre a marzo en vez de fallar: por eso se compara de vuelta.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Años cumplidos a hoy, o null si la fecha está incompleta o no es válida. */
export function ageAt(birthDate, today = todayInCordoba()) {
  if (!isValidBirthDate(birthDate, today)) return null;
  const beforeBirthday = today.slice(5) < birthDate.slice(5) ? 1 : 0;
  return today.slice(0, 4) - birthDate.slice(0, 4) - beforeBirthday;
}

export const lengthBetween = (value, min, max) => value.trim().length >= min && value.trim().length <= max;
const digits = (value) => value.replace(/\D/g, '').length;
export const isPhone = (value) => /^[\d\s+()-]+$/.test(value) && digits(value) >= 10 && digits(value) <= 15;
export const PHONE_MESSAGE = 'Escribí el celular con la característica: entre 10 y 15 números.';

function emailFormatError(value) {
  const email = value.trim();
  return (
    (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) &&
    'Escribí un email válido, por ejemplo nombre@correo.com.'
  );
}

function emailError(value) {
  const email = value.trim();
  const format = emailFormatError(email);
  if (format) return format;
  return /@batallon11\.com$/i.test(email) && 'Usá tu email personal: los de batallon11.com son del equipo.';
}

function passwordError(value) {
  if (value.length < 12) return 'La contraseña tiene que tener 12 caracteres como mínimo.';
  if (value.length > 256) return 'La contraseña puede tener hasta 256 caracteres.';
  return /^(admin|coord).*123!?$/i.test(value) && 'Esa contraseña es fácil de adivinar. Elegí otra.';
}

export const onlyErrors = (checks) => Object.fromEntries(Object.entries(checks).filter(([, message]) => message));

/** Nombre, apellido, DNI y fecha: iguales para el adulto y para cada chico. */
export function personChecks(data, today) {
  return {
    firstName: !lengthBetween(data.firstName, 1, 80) && 'Escribí el nombre (hasta 80 letras).',
    lastName: !lengthBetween(data.lastName, 1, 80) && 'Escribí el apellido (hasta 80 letras).',
    dni:
      !(/^[\d.\s]+$/.test(data.dni) && [7, 8].includes(digits(data.dni))) &&
      'El DNI tiene que tener 7 u 8 números.',
    birthDate: ageAt(data.birthDate, today) === null && 'Ingresá una fecha de nacimiento válida.',
  };
}

/** Datos del adulto: los comparten el registro y "Mi familia". */
export function adultChecks(data, today) {
  const person = personChecks(data, today);
  return {
    ...person,
    birthDate:
      person.birthDate ||
      (ageAt(data.birthDate, today) < 18 && 'Para crear la cuenta tenés que tener 18 años o más.'),
    address: !lengthBetween(data.address, 5, 200) && 'Escribí tu dirección (entre 5 y 200 letras).',
    phone: !isPhone(data.phone) && PHONE_MESSAGE,
  };
}

export const termsError = (accepted) =>
  accepted !== true && 'Para registrarte hace falta aceptar los términos y la política de privacidad.';

/** Mismas reglas que el servidor. Devuelve {campo: mensaje}. */
export function validateRegister(data, { today = todayInCordoba() } = {}) {
  return onlyErrors({
    ...adultChecks(data, today),
    email: emailError(data.email),
    password: passwordError(data.password),
    passwordConfirm:
      (!data.passwordConfirm && 'Repetí la contraseña.') ||
      (data.passwordConfirm !== data.password && 'Las contraseñas no coinciden.'),
    acceptTerms: termsError(data.acceptTerms),
  });
}

/** Errores del ingreso. `withCode`: ya se pidió el código de verificación. */
export function validateLogin({ email, password, totpCode }, withCode) {
  return onlyErrors({
    email: emailFormatError(email),
    password: !password && 'Escribí tu contraseña.',
    totpCode: withCode && !/^\d{6}$/.test(totpCode) && 'Escribí los 6 números del código.',
  });
}

/** Mensaje general cuando la falla no es de un campo. Nunca pide recargar: se perdería lo escrito. */
export function registerErrorMessage(err) {
  const status = err.response?.status;
  if (status === 403) return 'No pudimos validar el envío. Tocá "Registrarme" otra vez.';
  if (status === 400) return 'Hay datos que no pudimos aceptar. Revisalos y probá de nuevo.';
  return loginErrorMessage(err);
}
