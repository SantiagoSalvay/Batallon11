import { formatDate } from './memberFormat.js';

const DIFFS = {
  firstName: 'el nombre',
  lastName: 'el apellido',
  dni: 'el número de DNI',
  birthDate: 'la fecha de nacimiento',
};

export const RETRY_REASONS = [
  ['BORROSA', 'Está borrosa'],
  ['CORTADA', 'Está cortada'],
  ['REFLEJOS', 'Tiene reflejos'],
  ['LADO', 'Es el otro lado del DNI'],
  ['DATOS', 'Los datos no coinciden con los cargados'],
  ['OTRO', 'Otro motivo'],
];

const list = new Intl.ListFormat('es', { type: 'conjunction' });

/** Resultado automático en palabras: { label, detail, style }. */
export function autoText(result, diffs = []) {
  if (result === 'COINCIDE') {
    return { label: 'Coincide', detail: 'El código del DNI dice lo mismo que los datos cargados.', style: 'panel-estado-si' };
  }
  if (result === 'NO_COINCIDE') {
    const names = diffs.filter((d) => DIFFS[d]).map((d) => DIFFS[d]);
    const parts = [
      names.length > 0 && `Difiere: ${list.format(names)}.`,
      diffs.includes('adult') && 'Según el código, todavía no cumplió 18 años.',
    ].filter(Boolean);
    return {
      label: 'No coincide',
      detail: parts.join(' ') || 'El código no dice lo mismo que los datos cargados.',
      style: 'bg-red-100 text-red-900',
    };
  }
  return {
    label: 'No se pudo leer',
    detail:
      'Compará los datos a ojo. Es lo esperable en los DNI con chip, que traen un QR en el dorso: ahí los datos están en las líneas de letras de abajo.',
    style: 'bg-amber-100 text-amber-900',
  };
}

/** En qué está la verificación de una cuenta; sin datos es que todavía no mandó nada. */
export function statusText(identity) {
  const { status, method, decidedAt, decidedBy } = identity ?? {};
  if (status === 'VERIFICADA') {
    return `Verificada ${method === 'EN_PERSONA' ? 'en persona' : 'con foto'}${decidedAt ? ` el ${formatDate(decidedAt)}` : ''}${decidedBy ? ` por ${decidedBy}` : ''}`;
  }
  if (status === 'EN_REVISION') return method === 'EN_PERSONA' ? 'Va a mostrar el DNI en persona' : 'Mandó la foto: falta revisarla';
  if (status === 'OTRA_FOTO') return 'Se le pidió otra foto';
  return 'Falta su DNI';
}
