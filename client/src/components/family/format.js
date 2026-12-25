const day = (value, timeZone) => new Date(value).toLocaleDateString('es-AR', { dateStyle: 'long', timeZone });

export const formatDay = (instant) => day(instant, 'America/Argentina/Cordoba');
/** "YYYY-MM-DD" se interpreta en UTC: hay que mostrarla en UTC o se corre un día. */
export const formatBirthDate = (date) => day(date, 'UTC');
export const UNREADABLE_DNI = 'No pudimos leer el DNI guardado. Por favor, cargalo de nuevo.';
/** null: se guardó, pero el servidor no lo pudo descifrar. */
export const formatDni = (dni) => dni?.replace(/\B(?=(\d{3})+$)/g, '.') ?? UNREADABLE_DNI;
