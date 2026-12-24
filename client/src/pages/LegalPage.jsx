import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { Printer } from 'lucide-react';
import LEGAL from '../../../shared/legal.json';
import cookies from '../legal/cookies.json';
import imagenes from '../legal/imagenes.json';
import privacidad from '../legal/privacidad.json';
import terminos from '../legal/terminos.json';
import { PageBand } from '../components/SectionHeader.jsx';
import Seo from '../components/Seo.jsx';
import { useCookieConsent } from '../context/CookieConsentContext.jsx';
import { COOKIES } from '../lib/cookies.js';
import { parseLegalText } from '../lib/legalText.js';
import { SITE_URL } from '../lib/seo.js';
import { pageSeo } from '../lib/seoPages.js';

const DOCS = { privacidad, cookies, terminos, imagenes };
const updated = new Date(LEGAL.version).toLocaleDateString('es-AR', { dateStyle: 'long', timeZone: 'UTC' });
const linkClass = 'font-semibold text-petrol-900 underline underline-offset-4';

function Text({ children }) {
  return parseLegalText(children, LEGAL).map((part, i) => {
    if (typeof part === 'string') return part;
    const { label, href } = part;
    return href.startsWith('/') ? (
      <Link key={i} to={href} className={linkClass}>
        {label}
      </Link>
    ) : (
      <a key={i} href={href} rel="noopener noreferrer" className={linkClass}>
        {label}
      </a>
    );
  });
}

function CookieTable() {
  return (
    <>
      <p className="mb-2 min-[800px]:hidden print:hidden">Deslizá la tabla hacia el costado para verla completa.</p>
      <div
        role="region"
        aria-label="Tabla de cookies"
        tabIndex={0}
        className="public-card overflow-x-auto rounded-md print:overflow-visible"
      >
        <table className="w-full min-w-[46rem] break-normal text-left text-sm leading-6 print:min-w-0">
          <caption className="sr-only">Cookies y datos que se guardan en tu navegador</caption>
          <thead className="text-slate-600">
            <tr>
              {['Nombre', 'Tipo', 'Quién la pone', 'Para qué sirve', 'Cuánto dura'].map((title) => (
                <th key={title} scope="col" className="px-3 py-3">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COOKIES.map((c) => (
              <tr key={c.name} className="border-t border-slate-200 align-top text-slate-700">
                <th scope="row" className="px-3 py-3 text-petrol-950">{c.name}</th>
                <td className="px-3 py-3">{c.kind}</td>
                <td className="px-3 py-3">{c.owner}</td>
                <td className="px-3 py-3">{c.purpose}</td>
                <td className="px-3 py-3">{c.duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function CookiePreferences() {
  const { decided, external, openPreferences } = useCookieConsent();
  const state = external ? 'permitido' : 'no permitido';
  return (
    <div className="print:hidden">
      <p role="status">Contenido externo: {decided ? state : 'todavía no elegiste, así que no se carga'}.</p>
      <button type="button" onClick={openPreferences} className="public-button-outline mt-3">
        Cambiar preferencias
      </button>
    </div>
  );
}

function Block({ block }) {
  if (typeof block === 'string') return <p><Text>{block}</Text></p>;
  if (block.list) {
    return (
      <ul className="list-disc space-y-2 pl-6">
        {block.list.map((item) => (
          <li key={item}><Text>{item}</Text></li>
        ))}
      </ul>
    );
  }
  if (block.quote) {
    return (
      <blockquote className="border-l-4 border-petrol-600 pl-4">
        <Text>{block.quote}</Text>
      </blockquote>
    );
  }
  if (block.cookieTable) return <CookieTable />;
  return <CookiePreferences />;
}

/** Privacidad, cookies, términos e imágenes: el contenido está en src/legal/*.json. */
export default function LegalPage({ doc }) {
  const { title, summary, sections } = DOCS[doc];
  const { hash } = useLocation();

  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [doc, hash]);

  return (
    <div className="bg-papel">
      <Seo {...pageSeo(`/${doc}`, SITE_URL)} />
      <PageBand back="/" backLabel="Volver al inicio" title={title} />
      <div className="container-app py-10 sm:py-14">
        <article className="max-w-3xl [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-slate-700">
              Última actualización: <time dateTime={LEGAL.version}>{updated}</time>
            </p>
            <button type="button" onClick={() => window.print()} className="public-button-outline print:hidden">
              <Printer className="h-4 w-4" aria-hidden="true" />
              Imprimir
            </button>
          </div>

          <section aria-labelledby="resumen" className="public-card mt-6 rounded-md p-5 sm:p-6">
            <h2 id="resumen" className="font-serif text-xl font-bold text-petrol-900">En resumen</h2>
            <div className="mt-3 space-y-3 leading-7 text-slate-700">
              {summary.map((text) => (
                <p key={text}><Text>{text}</Text></p>
              ))}
            </div>
          </section>

          <nav aria-labelledby="indice" className="mt-8">
            <h2 id="indice" className="font-serif text-xl font-bold text-petrol-900">Índice</h2>
            <ol className="mt-2 list-decimal pl-6 text-slate-700">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className={`inline-block py-1 ${linkClass}`}>{s.title}</a>
                </li>
              ))}
            </ol>
          </nav>

          {sections.map((s) => (
            <section key={s.id} id={s.id} className="mt-10 scroll-mt-20">
              <h2 className="break-after-avoid font-serif text-2xl font-bold text-petrol-900">{s.title}</h2>
              <div className="mt-3 space-y-4 leading-7 text-slate-700">
                {s.blocks.map((block, i) => (
                  <Block key={i} block={block} />
                ))}
              </div>
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
