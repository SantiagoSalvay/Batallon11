import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../services/api.js';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import { ListState, Notice } from '../../components/admin/AdminUi.jsx';
import PeopleTabs from '../../components/admin/PeopleTabs.jsx';
import MemberDetail, { MinorPill, ReviewPill } from '../../components/admin/MemberDetail.jsx';

const formatDate = (d) => new Date(d).toLocaleDateString('es-AR');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const enrolled = (m) => (m.childrenCount ? `Anotó ${plural(m.childrenCount, 'hijo o hija', 'hijos')}` : 'Sin hijos anotados');

function MemberLink({ member, className = '' }) {
  return (
    <Link
      to={`?ficha=${member.id}`}
      data-ficha={member.id}
      className={`inline-flex min-h-12 items-center font-bold text-petrol-600 underline underline-offset-4 [overflow-wrap:anywhere] ${className}`}
    >
      {member.firstName} {member.lastName}
    </Link>
  );
}

function Age({ member }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      {member.age} años
      {member.isMinor && <MinorPill />}
      {member.needsReview && <ReviewPill />}
    </span>
  );
}

function MemberList({ items }) {
  return (
    <>
      <ul className="space-y-3 md:hidden">
        {items.map((m) => (
          <li key={m.id} className="public-card relative rounded-md p-4">
            <MemberLink member={m} className="after:absolute after:inset-0" />
            <div className="space-y-1 text-slate-700">
              <p><Age member={m} /></p>
              <p>{enrolled(m)}</p>
              <p>{m.phone}</p>
              <p className="[overflow-wrap:anywhere]">{m.email}</p>
              <p className="text-sm text-slate-600">Se registró el {formatDate(m.createdAt)}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="public-card hidden rounded-lg md:block">
        <table className="w-full table-fixed text-left text-sm">
          <caption className="sr-only">Personas registradas, de la más reciente a la más antigua</caption>
          <thead className="text-slate-600">
            <tr>
              <th scope="col" className="w-[27%] px-3 py-3">Nombre y apellido</th>
              <th scope="col" className="w-32 px-3 py-3">Edad</th>
              <th scope="col" className="w-20 px-3 py-3">Hijos</th>
              <th scope="col" className="px-3 py-3">Email y celular</th>
              <th scope="col" className="w-28 px-3 py-3">Registro</th>
            </tr>
          </thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id} className="border-t border-slate-200 text-slate-700">
                <th scope="row" className="px-3 py-2"><MemberLink member={m} /></th>
                <td className="px-3 py-2"><Age member={m} /></td>
                <td className="px-3 py-2">{m.childrenCount ?? 0}</td>
                <td className="px-3 py-2 [overflow-wrap:anywhere]">
                  <p>{m.email}</p>
                  <p>{m.phone}</p>
                </td>
                <td className="px-3 py-2">{formatDate(m.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** La ficha abierta vive en la URL (?ficha=ID); la búsqueda no, porque son datos personales. */
export default function MembersAdmin() {
  const [params, setParams] = useSearchParams();
  const ficha = params.get('ficha');
  const [text, setText] = useState('');
  // Cada objeto nuevo es un pedido: copiarlo alcanza para volver a cargar.
  const [query, setQuery] = useState({ q: '', page: 1 });
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState(null);
  const timer = useRef(null);
  const summary = useRef(null);
  const lastFicha = useRef(null);

  useEffect(() => {
    let stale = false;
    setFailed(false);
    api
      .post('/members/search', query)
      .then(({ data }) => {
        if (stale) return;
        const lastPage = Math.max(1, Math.ceil(data.total / data.pageSize));
        if (query.page > lastPage) setQuery({ ...query, page: lastPage });
        else setResult({ ...data, query });
      })
      .catch(() => {
        if (!stale) setFailed(true);
      });
    return () => {
      stale = true;
    };
  }, [query]);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (ficha) {
      lastFicha.current = ficha;
      setNotice(null);
      return undefined;
    }
    if (!lastFicha.current) return undefined;
    // Un cuadro después: AdminLayout sube la página al cambiar la URL y taparía el foco.
    const frame = requestAnimationFrame(() => {
      const links = [...document.querySelectorAll('[data-ficha]')];
      // La tarjeta y la fila existen a la vez; sólo una está a la vista.
      const link = links.find((el) => el.dataset.ficha === lastFicha.current && el.offsetParent);
      link?.scrollIntoView({ block: 'center' });
      (link ?? summary.current).focus({ preventScroll: true });
      lastFicha.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [ficha]);

  const close = () => setParams({}, { replace: true });

  if (ficha) {
    return (
      <MemberDetail
        key={ficha}
        id={ficha}
        onClose={close}
        onDeleted={() => {
          setNotice('Se eliminaron la cuenta y sus datos.');
          setResult(null);
          setQuery((prev) => ({ ...prev }));
          close();
        }}
      />
    );
  }

  const onSearch = (e) => {
    const { value } = e.target;
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const q = value.trim();
      setQuery((prev) => (prev.q === q ? prev : { q, page: 1 }));
    }, 300);
  };

  const goTo = (page) => {
    setNotice(null);
    setQuery({ ...query, page });
    summary.current.focus({ preventScroll: true });
    summary.current.scrollIntoView({ block: 'center' });
  };

  const busy = !failed && result?.query !== query;
  const pages = result ? Math.ceil(result.total / result.pageSize) : 0;
  const nobody = result?.totalMembers === 0;

  return (
    <>
      <PeopleTabs />
      <AdminPageHeader
        title="Registrados"
        description="Personas que crearon su cuenta en el sitio. Tocá un nombre para ver su ficha y a quiénes anotó."
      />
      <div className="mb-4 max-w-xl">
        <label className="panel-label" htmlFor="buscar-registrados">Buscar por nombre, apellido o email</label>
        <input
          id="buscar-registrados"
          type="search"
          className="panel-field"
          maxLength={100}
          autoComplete="off"
          value={text}
          onChange={onSearch}
        />
      </div>
      <div ref={summary} tabIndex={-1} className="!outline-none">
        {notice && <Notice>{notice}</Notice>}
        <p role="status" className="mb-4 min-h-6 font-semibold text-slate-700">
          {!failed && result && (
            <>
              {result.query.q && `${plural(result.total, 'coincidencia', 'coincidencias')} de `}
              {plural(result.totalMembers, 'persona registrada', 'personas registradas')}
            </>
          )}
        </p>
      </div>
      <div aria-busy={busy} className={busy && result ? 'opacity-60' : ''}>
        <ListState
          items={result?.items}
          failed={failed}
          load={() => setQuery({ ...query })}
          emptyTitle={nobody ? 'Todavía no se registró nadie' : 'Sin resultados'}
          emptyText={
            nobody
              ? 'Cuando alguien cree su cuenta en el sitio, va a aparecer acá.'
              : 'Nadie coincide con la búsqueda. Probá con menos letras o revisá las tildes.'
          }
        >
          {result && <MemberList items={result.items} />}
          {pages > 1 && (
            <nav aria-label="Páginas de registrados" className="mt-6 flex letra:flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                className="panel-accion !flex-none disabled:opacity-50"
                disabled={busy || result.page <= 1}
                onClick={() => goTo(result.page - 1)}
              >
                Anterior
              </button>
              <p className="text-center font-semibold text-slate-700">
                Página {result.page} de {pages}
              </p>
              <button
                type="button"
                className="panel-accion !flex-none disabled:opacity-50"
                disabled={busy || result.page >= pages}
                onClick={() => goTo(result.page + 1)}
              >
                Siguiente
              </button>
            </nav>
          )}
        </ListState>
      </div>
    </>
  );
}
