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

export function isMinor(birthDate, today = todayInCordoba()) {
  if (!isValidBirthDate(birthDate, today)) return false;
  const beforeBirthday = today.slice(5) < birthDate.slice(5) ? 1 : 0;
  return today.slice(0, 4) - birthDate.slice(0, 4) - beforeBirthday < 18;
}

const lengthBetween = (value, min, max) => value.trim().length >= min && value.trim().length <= max;
const digits = (value) => value.replace(/\D/g, '').length;
const isPhone = (value) => /^[\d\s+()-]+$/.test(value) && digits(value) >= 10 && digits(value) <= 15;
const PHONE_MESSAGE = 'Escribí el celular con la característica: entre 10 y 15 números.';

function emailError(value) {
  const email = value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
    return 'Escribí un email válido, por ejemplo nombre@correo.com.';
  }
  return /@batallon11\.com$/i.test(email) && 'Usá tu email personal: los de batallon11.com son del equipo.';
}

function passwordError(value) {
  if (value.length < 12) return 'La contraseña tiene que tener 12 caracteres como mínimo.';
  if (value.length > 256) return 'La contraseña puede tener hasta 256 caracteres.';
  return /^(admin|coord).*123!?$/i.test(value) && 'Esa contraseña es fácil de adivinar. Elegí otra.';
}

/** Mismas reglas que POST /api/auth/register. Devuelve {campo: mensaje}, vacío si está todo bien. */
export function validateRegister(data, today = todayInCordoba()) {
  const minor = isMinor(data.birthDate, today);
  const checks = {
    firstName: !lengthBetween(data.firstName, 1, 80) && 'Escribí tu nombre (hasta 80 letras).',
    lastName: !lengthBetween(data.lastName, 1, 80) && 'Escribí tu apellido (hasta 80 letras).',
    dni:
      !(/^[\d.\s]+$/.test(data.dni) && [7, 8].includes(digits(data.dni))) &&
      'El DNI tiene que tener 7 u 8 números.',
    birthDate: !isValidBirthDate(data.birthDate, today) && 'Ingresá una fecha de nacimiento válida.',
    address: !lengthBetween(data.address, 5, 200) && 'Escribí tu dirección (entre 5 y 200 letras).',
    guardianName:
      minor && !lengthBetween(data.guardianName, 1, 80) && 'Escribí el nombre del adulto (hasta 80 letras).',
    guardianPhone: minor && !isPhone(data.guardianPhone) && PHONE_MESSAGE,
    phone: !isPhone(data.phone) && PHONE_MESSAGE,
    email: emailError(data.email),
    password: passwordError(data.password),
    passwordConfirm:
      (!data.passwordConfirm && 'Repetí la contraseña.') ||
      (data.passwordConfirm !== data.password && 'Las contraseñas no coinciden.'),
    acceptTerms: data.acceptTerms !== true && 'Para registrarte hace falta aceptar los términos y condiciones.',
    consent: data.consent !== true && 'Para registrarte hace falta aceptar el uso de los datos.',
  };
  return Object.fromEntries(Object.entries(checks).filter(([, message]) => message));
}

/** Mensaje general cuando la falla no es de un campo. Nunca pide recargar: se perdería lo escrito. */
export function registerErrorMessage(err) {
  const status = err.response?.status;
  if (status === 403) return 'No pudimos validar el envío. Tocá "Registrarme" otra vez.';
  if (status === 400) return 'Hay datos que no pudimos aceptar. Revisalos y probá de nuevo.';
  return loginErrorMessage(err);
}
