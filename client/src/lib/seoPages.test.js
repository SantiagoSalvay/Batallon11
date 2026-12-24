import { describe, expect, it } from 'vitest';
import LEGAL from '../../../shared/legal.json';
import { PAGES, buildTitle, eventsLd, renderBody, renderHead } from './seoPages.js';

const SITE = 'https://ejemplo.test';

describe('seoPages', () => {
  it('cada página tiene título, descripción y canonical propios', () => {
    expect(new Set(PAGES.map((p) => buildTitle(p.title))).size).toBe(PAGES.length);
    expect(new Set(PAGES.map((p) => p.description)).size).toBe(PAGES.length);
    for (const p of PAGES) {
      expect(p.description.length).toBeLessThanOrEqual(160);
      expect(renderHead(p.path, SITE)).toContain(`rel="canonical" href="${SITE}${p.path}"`);
      expect(renderBody(p.path).match(/<h1>/g)).toHaveLength(1);
    }
  });

  it('las páginas legales están en el sitemap, y sin el registro abierto solo /cookies', () => {
    const legal = ['/privacidad', '/cookies', '/terminos', '/imagenes'];
    const listed = PAGES.filter((p) => p.sitemap && legal.includes(p.path)).map((p) => p.path);
    expect(listed).toEqual(LEGAL.registroAbierto ? legal : ['/cookies']);
  });

  it('escribe JSON-LD válido', () => {
    const blocks = [...renderHead('/', SITE).matchAll(/ld\+json"[^>]*>(.*?)<\/script>/g)];
    expect(blocks.map((b) => JSON.parse(b[1])['@type'])).toEqual(['Organization', 'WebSite']);
  });

  it('solo informa eventos próximos con lugar, en la fecha de Argentina', () => {
    const base = { title: 'Campamento', location: 'Mendoza', date: '2999-01-03T03:00:00.000Z', imageUrl: '/media/a.webp' };
    const ld = eventsLd([base, { ...base, location: '' }, { ...base, date: '2020-01-01T03:00:00.000Z' }], SITE);
    expect(ld).toHaveLength(1);
    expect(ld[0]).toMatchObject({ startDate: '2999-01-03', image: `${SITE}/media/a.webp` });
  });
});
