/** "YYYY-MM-DD" se interpreta en UTC: hay que mostrarla en UTC o se corre un día. */
export const formatBirthDate = (d) =>
  new Date(d).toLocaleDateString('es-AR', { dateStyle: 'long', timeZone: 'UTC' });

export const formatDni = (dni) => dni.replace(/\B(?=(\d{3})+$)/g, '.');
