import { localStageBySlug, stageForAge } from './stages.js';
import { loginErrorMessage } from './loginError.js';
import {
  adultChecks,
  ageAt,
  isPhone,
  lengthBetween,
  onlyErrors,
  personChecks,
  PHONE_MESSAGE,
  termsError,
  todayInCordoba,
} from './register.js';

export const RELATIONSHIPS = { MADRE: 'Madre', PADRE: 'Padre', TUTOR: 'Tutor o tutora', OTRO: 'Otro vínculo' };

export const ANSWERS = { NO: 'No tiene', YES: 'Sí', TALK: 'Prefiero hablarlo en persona' };

export const QUESTIONS = [
  { key: 'allergies', title: 'Alergias', detail: '¿A qué? ¿Qué le pasa y qué hay que hacer?' },
  { key: 'conditions', title: 'Enfermedades o condiciones', detail: '¿Cuáles? ¿Qué tenemos que tener en cuenta?' },
  { key: 'medication', title: 'Medicación que toma', detail: '¿Cuál, qué dosis y en qué horario?' },
  { key: 'diet', title: 'Restricciones alimentarias', detail: '¿Qué no puede comer?' },
];

export const HEALTH_EXTRAS = ['insurance', 'insuranceNumber', 'emergencyInstructions', 'notes'];

export const GOOGLE_LINK_MESSAGES = {
  vinculada: { type: 'ok', text: 'Listo: desde ahora también podés ingresar con Google.' },
  'en-uso': { type: 'error', text: 'Esa cuenta de Google ya está vinculada a otra cuenta del sitio. Probá con otra.' },
  error: { type: 'error', text: 'No pudimos vincular Google. Probá de nuevo desde “Mis datos”.' },
};

/** El formulario que sigue para anotar al primer hijo o hija; null si no falta ninguno. */
export function nextStep({ account, members }) {
  if (!account.canEnroll) return null;
  if (account.needsData) return 'account';
  if (!account.canAdd) return 'identity';
  return members.length === 0 ? 'child' : null;
}

const IDENTITY_STATUS = {
  FALTA: 'Falta tu DNI',
  EN_REVISION: 'En revisión',
  VERIFICADA: 'Verificada',
  OTRA_FOTO: 'Necesitamos otra foto',
};

export const identityStatus = ({ status, method }) =>
  status === 'EN_REVISION' && method === 'EN_PERSONA' ? 'En revisión: lo mostrás en persona' : IDENTITY_STATUS[status];

export const IDENTITY_REASONS = {
  BORROSA: 'La foto salió borrosa y no se leen los datos.',
  CORTADA: 'En la foto no se ve el DNI completo.',
  REFLEJOS: 'La foto tiene reflejos que tapan los datos.',
  LADO: 'Es el otro lado del DNI: necesitamos el que tiene el código.',
  DATOS: 'Los datos del DNI no son iguales a los que cargaste. Revisalos en “Mis datos” antes de mandar otra foto.',
  OTRO: 'No pudimos usar la foto. Probá con otra o mostranos el DNI en persona.',
  VENCIDA: 'Pasaron 30 días sin que llegáramos a revisar tu foto y la descartamos. Necesitamos que mandes otra.',
};

export const validateIdentity = (data) =>
  onlyErrors({
    photo: !data.photo && 'Elegí o sacá la foto de tu DNI.',
    consent: data.consent !== true && 'Para enviar la foto hace falta tu permiso.',
  });

/** Lo que se muestra apenas se carga la fecha; null si todavía no es válida. */
export function stagePreview(birthDate, today = todayInCordoba()) {
  const age = ageAt(birthDate, today);
  if (age === null) return null;
  return { age, stage: stageForAge(age) };
}

export const yearsText = (age) => `${age} ${age === 1 ? 'año' : 'años'}`;
export const stageName = (slug) => localStageBySlug(slug)?.name ?? 'Sin etapa';

const EMERGENCY = ['name', 'relationship', 'phone'];

export const emergencyToForm = (emergency) =>
  Object.fromEntries(EMERGENCY.map((key) => [`emergency.${key}`, emergency?.[key] ?? '']));

/** null si no se completó nada: el contacto es opcional. */
export function emergencyFromForm(data) {
  const values = EMERGENCY.map((key) => [key, data[`emergency.${key}`].trim()]);
  return values.some(([, value]) => value) ? Object.fromEntries(values) : null;
}

function emergencyChecks(data) {
  const emergency = emergencyFromForm(data);
  if (!emergency) return {};
  return {
    'emergency.name': !lengthBetween(emergency.name, 1, 80) && 'Escribí el nombre del contacto (hasta 80 letras).',
    'emergency.relationship':
      !lengthBetween(emergency.relationship, 1, 40) && 'Escribí qué es del chico o la chica, por ejemplo abuela.',
    'emergency.phone': !isPhone(emergency.phone) && PHONE_MESSAGE,
  };
}

export const validateAccount = (data, today = todayInCordoba()) => onlyErrors(adultChecks(data, today));

export const validateNewAccount = (data, today = todayInCordoba()) =>
  onlyErrors({ ...adultChecks(data, today), acceptTerms: termsError(data.acceptTerms) });

export const validateSelf = (data) => onlyErrors(emergencyChecks(data));

export const validateChild = (data, today = todayInCordoba()) =>
  onlyErrors({
    ...personChecks(data, today),
    relationship: !RELATIONSHIPS[data.relationship] && 'Elegí tu vínculo.',
    ...emergencyChecks(data),
  });

/** Sin ficha, las cuatro respuestas quedan vacías: "No tiene" nunca se supone. */
export function healthToForm(health) {
  return {
    ...Object.fromEntries(
      QUESTIONS.flatMap(({ key }) => [
        [`health.${key}.answer`, health?.[key].answer ?? ''],
        [`health.${key}.detail`, health?.[key].detail ?? ''],
      ])
    ),
    ...Object.fromEntries(HEALTH_EXTRAS.map((key) => [`health.${key}`, health?.[key] ?? ''])),
    consent: false,
  };
}

export function healthFromForm(data) {
  const answers = QUESTIONS.map(({ key }) => {
    const answer = data[`health.${key}.answer`];
    return [key, { answer, detail: answer === 'YES' ? data[`health.${key}.detail`].trim() : '' }];
  });
  const extras = HEALTH_EXTRAS.map((key) => [key, data[`health.${key}`].trim()]);
  return Object.fromEntries([...answers, ...extras]);
}

export function validateHealth(data) {
  const health = healthFromForm(data);
  return onlyErrors({
    ...Object.fromEntries(
      QUESTIONS.flatMap(({ key }) => [
        [`health.${key}.answer`, !ANSWERS[health[key].answer] && 'Elegí una de las tres opciones.'],
        [`health.${key}.detail`, health[key].answer === 'YES' && !health[key].detail && 'Contanos el detalle.'],
      ])
    ),
    consent: data.consent !== true && 'Para guardar la ficha hace falta tu permiso.',
  });
}

/** Falla que no es de un campo. Nunca pide recargar: se perdería lo escrito. */
export function familyErrorMessage(err) {
  const { status, data } = err.response ?? {};
  if (!status) return 'No hay conexión. Lo que escribiste sigue acá: revisá tu internet y tocá el botón otra vez.';
  if (status === 401) {
    return 'Pasó mucho tiempo y hay que ingresar de nuevo. Abrí el sitio en otra pestaña, ingresá y volvé acá a tocar el botón: lo que escribiste no se borra.';
  }
  if (status === 404) return 'Esa persona ya no está activa en tu familia. Volvé a “Mi familia” y revisá la lista.';
  // El servidor explica estas fallas mejor que un mensaje general (503: hay muchas fotos en proceso).
  if ([400, 403, 409, 429, 503].includes(status) && data?.message) return data.message;
  if (status === 403) return 'No pudimos guardar los datos. Tocá el botón otra vez.';
  if (status === 400) return 'Hay datos que no pudimos aceptar. Revisalos y probá de nuevo.';
  if (status === 413) return 'La foto pesa demasiado. Probá con otra.';
  return loginErrorMessage(err);
}
