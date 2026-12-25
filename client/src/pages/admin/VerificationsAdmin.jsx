import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import PeopleTabs from '../../components/admin/PeopleTabs.jsx';
import VerificationDetail from '../../components/admin/VerificationDetail.jsx';
import { ListState, Notice } from '../../components/admin/AdminUi.jsx';
import { fullName } from '../../components/admin/ChildInfo.jsx';
import { formatDate } from '../../components/admin/memberFormat.js';
import { useAdminList } from '../../components/admin/useAdminSection.js';
import { autoText, statusText } from '../../components/admin/verification.js';

function Row({ item }) {
  const withPhoto = item.status === 'EN_REVISION' && item.method === 'FOTO';
  const auto = autoText(item.autoResult);
  return (
    <li className="public-card relative rounded-md p-3 sm:p-4">
      <Link
        to={`?ficha=${item.userId}`}
        data-ficha={item.userId}
        className="inline-flex min-h-12 items-center text-lg font-bold text-petrol-600 underline underline-offset-4 after:absolute after:inset-0 [overflow-wrap:anywhere]"
      >
        {fullName(item)}
      </Link>
      <p className="text-slate-700">
        {statusText(item)}. {item.submittedAt && `Espera desde el ${formatDate(item.submittedAt)}. `}
        {item.childrenCount > 0 && `Anotó ${item.childrenCount} ${item.childrenCount === 1 ? 'hijo o hija' : 'hijos'}.`}
      </p>
      {(withPhoto || item.changedAt) && (
        <ul aria-label="Marcas" className="mt-2 flex flex-wrap gap-1.5">
          {withPhoto && <li className={`panel-estado ${auto.style}`}>{auto.label}</li>}
          {item.changedAt && <li className="panel-estado bg-amber-100 text-amber-900">Cambió sus datos después de verificarse</li>}
        </ul>
      )}
    </li>
  );
}

/** La cuenta abierta vive en la URL (?ficha=ID), sin datos personales. */
export default function VerificationsAdmin() {
  const [params, setParams] = useSearchParams();
  const ficha = params.get('ficha');
  const { items: data, failed, load } = useAdminList('/verifications');
  const items = data?.items;
  const [notice, setNotice] = useState(null);
  const summary = useRef(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (ficha) {
      wasOpen.current = true;
      setNotice(null);
      return undefined;
    }
    if (!wasOpen.current) return undefined;
    wasOpen.current = false;
    load();
    // Un cuadro después: AdminLayout sube la página al cambiar la URL.
    const frame = requestAnimationFrame(() => summary.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [ficha, load]);

  const close = () => setParams({}, { replace: true });

  if (ficha) {
    return (
      <VerificationDetail
        key={ficha}
        id={ficha}
        onClose={close}
        onDecided={(message) => {
          setNotice(message);
          close();
        }}
      />
    );
  }

  return (
    <>
      <PeopleTabs />
      <AdminPageHeader
        title="Por verificar"
        description="Adultos que crearon su cuenta y esperan que alguien mire su DNI. Hasta entonces, los chicos que anotaron no aparecen en las listas de su etapa."
      />
      <div ref={summary} tabIndex={-1} className="!outline-none">
        {notice && <Notice>{notice}</Notice>}
        <p role="status" className="mb-4 min-h-6 font-semibold text-slate-700">
          {!failed && items && `${items.length} ${items.length === 1 ? 'cuenta' : 'cuentas'}`}
        </p>
      </div>
      <ListState
        items={items}
        failed={failed}
        load={load}
        emptyTitle="No hay nadie por verificar"
        emptyText="Cuando una familia mande la foto del DNI o elija mostrarlo en persona, va a aparecer acá."
      >
        <ul className="space-y-3">{items?.map((item) => <Row key={item.userId} item={item} />)}</ul>
      </ListState>
    </>
  );
}
