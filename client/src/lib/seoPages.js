// Fuente única del SEO de las páginas públicas. La usan los componentes en el navegador,
// vite.config.js (un HTML por página y sitemap.xml) y scripts/amplify-manifest.mjs (rutas).
// Tiene que poder correr en Node: nada de window ni import.meta.env.
import LEGAL from '../../../shared/legal.json' with { type: 'json' };
import STAGES from '../../../shared/stagesData.json' with { type: 'json' };
import { SOCIAL_LINKS } from './social.js';

export const SITE_BRAND = 'Batallón 11 General José María Paz';
export const DEFAULT_TITLE = 'Batallón 11 Córdoba | Exploradores Argentinos de Don Bosco';
export const DEFAULT_DESCRIPTION =
  'Batallón 11 General José María Paz de Exploradores Argentinos de Don Bosco, en Córdoba. Conocé las etapas, los eventos, las fotos y cómo sumarte.';
export const SHARE_IMAGE = { path: '/img/compartir.jpg', width: 960, height: 504 };

export function buildTitle(title) {
  return title ? `${title} | Batallón 11 Córdoba` : DEFAULT_TITLE;
}

function clip(text, max = 160) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/[\s,;:.]+\S*$/, '')}…`;
}

const HOME = { name: 'Inicio', path: '/' };
const stages = [...STAGES].sort((a, b) => a.order - b.order);

/** `text` es lo que leen los buscadores que no ejecutan JavaScript. */
export const PAGES = [
  {
    path: '/',
    description: DEFAULT_DESCRIPTION,
    heading: SITE_BRAND,
    text: [
      'El Batallón 11 General José María Paz forma parte de los Exploradores Argentinos de Don Bosco. Es un espacio donde niños, adolescentes y jóvenes de Córdoba encuentran pertenencia, amistad, aventura y una propuesta de crecimiento con valores.',
    ],
    sitemap: true,
  },
  {
    path: '/publicaciones',
    title: 'Publicaciones y novedades',
    description:
      'Novedades del Batallón 11 General José María Paz, en Córdoba: actividades, campamentos, celebraciones y vida de las etapas.',
    crumbs: [HOME, { name: 'Publicaciones', path: '/publicaciones' }],
    sitemap: true,
  },
  {
    path: '/galeria',
    title: 'Galería de fotos',
    description:
      'Fotos del Batallón 11 General José María Paz, en Córdoba: actividades, campamentos y momentos compartidos por todas las etapas.',
    crumbs: [HOME, { name: 'Galería', path: '/galeria' }],
    sitemap: true,
  },
  ...[
    {
      path: '/privacidad',
      title: 'Política de privacidad',
      description:
        'Qué datos personales pide el sitio del Batallón 11, para qué se usan, quién los ve y cómo pedir que se corrijan o se borren.',
    },
    {
      path: '/cookies',
      title: 'Política de cookies',
      description:
        'Qué cookies usa el sitio del Batallón 11, para qué sirve cada una, cuánto duran y cómo cambiar tus preferencias.',
    },
    {
      path: '/terminos',
      title: 'Términos y condiciones',
      description: 'Condiciones para usar el sitio del Batallón 11 y tu cuenta: conducta, contenido, enlaces y baja.',
    },
    {
      path: '/imagenes',
      title: 'Uso de imágenes',
      description:
        'Cómo elige el Batallón 11 las fotos que publica, en especial las de menores, y cómo pedir que se quite una.',
    },
  ]
    // Las otras tres necesitan los datos del dueño: salen cuando se abre el registro.
    .filter(({ path }) => LEGAL.registroAbierto || path === '/cookies')
    .map((page) => ({ ...page, crumbs: [HOME, { name: page.title, path: page.path }], sitemap: true })),
  ...stages.flatMap(({ slug, name, motto, description, emblemExplanation }) => {
    const path = `/etapas/${slug}`;
    const crumbs = [HOME, { name, path }];
    return [
      {
        path,
        title: `Etapa ${name}`,
        description: clip(`${name}, etapa del Batallón 11 de Exploradores de Don Bosco en Córdoba. ${description}`),
        crumbs,
        text: [`Lema: ${motto}`, ...description.split('\n\n'), ...emblemExplanation.split('\n\n')],
        sitemap: true,
      },
      // Fuera del sitemap: mientras la etapa no publique nada, estos listados están vacíos.
      {
        path: `${path}/publicaciones`,
        title: `Publicaciones de ${name}`,
        description: `Publicaciones y novedades de la etapa ${name} del Batallón 11 General José María Paz, en Córdoba.`,
        crumbs: [...crumbs, { name: 'Publicaciones', path: `${path}/publicaciones` }],
      },
      {
        path: `${path}/galeria`,
        title: `Galería de ${name}`,
        description: `Fotos de la etapa ${name} del Batallón 11 General José María Paz: actividades, campamentos y momentos compartidos.`,
        crumbs: [...crumbs, { name: 'Galería', path: `${path}/galeria` }],
      },
    ];
  }),
];

/** Archivo estático de cada página dentro del build. */
export const pageFile = (path) => (path === '/' ? '/index.html' : `${path}.html`);

function organizationLd(siteUrl) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${siteUrl}/#organizacion`,
    name: SITE_BRAND,
    alternateName: ['Batallón 11', 'Batallón 11 Córdoba', 'Batallón 11 Gral. José María Paz'],
    url: `${siteUrl}/`,
    logo: `${siteUrl}/LogoBatallon11.png`,
    image: `${siteUrl}${SHARE_IMAGE.path}`,
    description: DEFAULT_DESCRIPTION,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Córdoba',
      addressRegion: 'Córdoba',
      addressCountry: 'AR',
    },
    areaServed: 'Córdoba, Argentina',
    parentOrganization: { '@type': 'Organization', name: 'Exploradores Argentinos de Don Bosco' },
    sameAs: SOCIAL_LINKS.map(({ href }) => href.split('?')[0]),
  };
}

function websiteLd(siteUrl) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Batallón 11',
    alternateName: SITE_BRAND,
    url: `${siteUrl}/`,
    inLanguage: 'es-AR',
    publisher: { '@id': `${siteUrl}/#organizacion` },
  };
}

function breadcrumbLd(crumbs, siteUrl) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(({ name, path }, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: `${siteUrl}${path}`,
    })),
  };
}

/** Próximas actividades como schema.org/Event. Google exige un lugar: sin él, se omiten. */
export function eventsLd(events, siteUrl) {
  return events
    .filter((e) => e.location && new Date(e.date) >= new Date().setHours(0, 0, 0, 0))
    .map((e) => ({
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: e.title,
      description: e.description || undefined,
      startDate: new Date(e.date).toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Cordoba' }),
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: e.location, address: e.location },
      image: e.imageUrl ? new URL(e.imageUrl, siteUrl).href : undefined,
      organizer: { '@type': 'Organization', name: SITE_BRAND, url: `${siteUrl}/` },
    }));
}

/** Props de <Seo> para una página pública. */
export function pageSeo(path, siteUrl) {
  const page = PAGES.find((p) => p.path === path);
  const jsonLd = page.crumbs
    ? [breadcrumbLd(page.crumbs, siteUrl)]
    : [organizationLd(siteUrl), websiteLd(siteUrl)];
  return { title: page.title, description: page.description, path, jsonLd };
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Etiquetas del <head> ya escritas en el HTML, para quien no ejecuta JavaScript. */
export function renderHead(path, siteUrl) {
  const { title, description, jsonLd } = pageSeo(path, siteUrl);
  const url = siteUrl + path;
  const image = siteUrl + SHARE_IMAGE.path;
  const meta = (key, name, content) => `<meta ${key}="${name}" content="${escapeHtml(content)}" />`;
  return [
    `<title>${escapeHtml(buildTitle(title))}</title>`,
    meta('name', 'description', description),
    meta('name', 'robots', 'index, follow, max-image-preview:large'),
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE_BRAND),
    meta('property', 'og:locale', 'es_AR'),
    meta('property', 'og:url', url),
    meta('property', 'og:title', buildTitle(title)),
    meta('property', 'og:description', description),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', SHARE_IMAGE.width),
    meta('property', 'og:image:height', SHARE_IMAGE.height),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', buildTitle(title)),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image),
    ...jsonLd.map(
      (block) =>
        `<script type="application/ld+json" data-seo-jsonld>${JSON.stringify(block).replace(/</g, '\\u003c')}</script>`
    ),
  ].join('\n    ');
}

/** Contenido básico y enlaces a las demás páginas, para quien no ejecuta JavaScript. */
export function renderBody(path) {
  const page = PAGES.find((p) => p.path === path);
  const links = PAGES.filter((p) => p.sitemap && p.path !== path);
  return [
    '<noscript>',
    `<h1>${escapeHtml(page.heading || page.title)}</h1>`,
    ...(page.text || [page.description]).map((t) => `<p>${escapeHtml(t)}</p>`),
    '<ul>',
    ...links.map((p) => `<li><a href="${p.path}">${escapeHtml(p.title || 'Inicio')}</a></li>`),
    '</ul>',
    '</noscript>',
  ].join('\n    ');
}
