/** Reemplaza {{clave}} por el dato de shared/legal.json. */
export const fillLegal = (text, data) => text.replace(/\{\{(\w+)\}\}/g, (match, key) => data[key] ?? match);

// Mientras falte el email, el marcador se ve como texto y no como un enlace roto.
const SAFE_HREF = /^(\/(?!\/)|mailto:[^\s@]+@[^\s@]+$|https:)/;

/** Parte un texto legal en trozos: string, o {label, href} por cada [texto](url). */
export function parseLegalText(text, data) {
  // Los enlaces se buscan antes de reemplazar: un dato con corchetes no tiene que romperlos.
  return text.split(/(\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((part) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!link) return fillLegal(part, data);
    const [label, href] = [fillLegal(link[1], data), fillLegal(link[2], data)];
    return SAFE_HREF.test(href) ? { label, href } : label;
  });
}
