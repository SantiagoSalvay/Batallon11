export const CHOICE_KEY = 'batallon11-cookies';
/** Subirla vuelve a preguntarles a todos: hacelo si cambian las categorías o lo que cargan. */
export const CHOICE_VERSION = 1;

/** La elección guardada, o null si hay que preguntar: no hay, cambió la versión o pasaron 12 meses. */
export function parseChoice(raw, now = new Date()) {
  try {
    const { version, date, external } = JSON.parse(raw);
    const since = new Date(date);
    const until = new Date(since);
    until.setFullYear(until.getFullYear() + 1);
    const valid = version === CHOICE_VERSION && typeof external === 'boolean' && since <= now && now < until;
    return valid ? { external } : null;
  } catch {
    return null;
  }
}

export function readChoice() {
  try {
    return parseChoice(localStorage.getItem(CHOICE_KEY));
  } catch {
    return null;
  }
}

export function saveChoice(external) {
  try {
    localStorage.setItem(
      CHOICE_KEY,
      JSON.stringify({ version: CHOICE_VERSION, date: new Date().toISOString(), external })
    );
  } catch {
    // Sin almacenamiento, la elección vale hasta cerrar la página.
  }
}
