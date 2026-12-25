/** "YYYY-MM-DD" se interpreta en UTC: hay que mostrarla en UTC o se corre un día. */
export const formatBirthDate = (d) =>
  new Date(d).toLocaleDateString('es-AR', { dateStyle: 'long', timeZone: 'UTC' });

/** null si el servidor no lo pudo descifrar: que falte uno no tira abajo la ficha ni la lista impresa. */
export const formatDni = (dni) => dni?.replace(/\B(?=(\d{3})+$)/g, '.') ?? 'No disponible';

export const formatDate = (d) => new Date(d).toLocaleDateString('es-AR', { dateStyle: 'long' });

export function photoConsent({ photoConsentAt, photoConsentRevokedAt }) {
  if (!photoConsentAt) return 'No autorizada';
  if (!photoConsentRevokedAt) return `Autorizada el ${formatDate(photoConsentAt)}`;
  return `Retirada el ${formatDate(photoConsentRevokedAt)} (se había dado el ${formatDate(photoConsentAt)})`;
}
