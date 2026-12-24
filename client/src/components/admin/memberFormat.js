/** "YYYY-MM-DD" se interpreta en UTC: hay que mostrarla en UTC o se corre un día. */
export const formatBirthDate = (d) =>
  new Date(d).toLocaleDateString('es-AR', { dateStyle: 'long', timeZone: 'UTC' });

export const formatDni = (dni) => dni.replace(/\B(?=(\d{3})+$)/g, '.');

export const formatDate = (d) => new Date(d).toLocaleDateString('es-AR', { dateStyle: 'long' });

export function photoConsent({ photoConsentAt, photoConsentRevokedAt }) {
  if (!photoConsentAt) return 'No autorizada';
  if (!photoConsentRevokedAt) return `Autorizada el ${formatDate(photoConsentAt)}`;
  return `Retirada el ${formatDate(photoConsentRevokedAt)} (se había dado el ${formatDate(photoConsentAt)})`;
}
