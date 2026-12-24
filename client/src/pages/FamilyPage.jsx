import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Pencil, Plus } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { GOOGLE_LINK_MESSAGES, stageName } from '../lib/family.js';
import { DeleteDialog, ListState, Notice } from '../components/admin/AdminUi.jsx';
import AccountForm from '../components/family/AccountForm.jsx';
import HealthForm from '../components/family/HealthForm.jsx';
import PersonCard, { hasPhotoConsent, PhotoConsent } from '../components/family/PersonCard.jsx';
import PersonForm from '../components/family/PersonForm.jsx';
import { formatBirthDate, formatDni } from '../components/family/format.js';
import GoogleButton from '../components/GoogleButton.jsx';
import { PageBand } from '../components/SectionHeader.jsx';
import Seo from '../components/Seo.jsx';

const PATH = '/mi-familia';
const sectionTitle = 'font-serif text-2xl font-bold text-petrol-900';

function AccountCard({ account, onEdit }) {
  const rows = [
    ['Nombre y apellido', `${account.firstName} ${account.lastName}`],
    ['Email', account.email],
    ['Celular', account.phone],
    ['DNI', formatDni(account.dni)],
    ['Fecha de nacimiento', formatBirthDate(account.birthDate)],
    ['Dirección', account.address],
    ...(account.googleLinked ? [['Ingreso con Google', 'Vinculado']] : []),
  ];
  return (
    <section aria-labelledby="tus-datos" className="public-card h-fit rounded-lg p-4 sm:p-6">
      <h2 id="tus-datos" className={sectionTitle}>
        Tus datos
      </h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="font-semibold text-petrol-950 [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
      {account.canEnroll && (
        <button type="button" onClick={onEdit} className="panel-accion mt-5 w-full">
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Corregir mis datos
        </button>
      )}
      {!account.googleLinked && (
        <div className="mt-4 empty:hidden">
          <GoogleButton intent="link" />
        </div>
      )}
    </section>
  );
}

export default function FamilyPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const [family, setFamily] = useState(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState(() => {
    const google = params.get('google') ?? '';
    return Object.hasOwn(GOOGLE_LINK_MESSAGES, google) ? GOOGLE_LINK_MESSAGES[google] : null;
  });
  const [toConfirm, setToConfirm] = useState(null);
  const top = useRef(null);

  // El formulario abierto vive en el historial, sin datos en la dirección: así Atrás vuelve a la lista.
  const view = state?.view ?? null;
  const hasGoogleParam = params.has('google');

  useEffect(() => {
    if (hasGoogleParam) setParams({}, { replace: true });
  }, [hasGoogleParam, setParams]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await api.get('/family');
      setFamily(data);
    } catch (err) {
      // Sin sesión, MemberRoute lleva al ingreso.
      if (err.response?.status === 401) await refresh();
      setFailed(true);
    }
  }, [refresh]);

  useEffect(() => {
    load();
  }, [load]);

  const lastView = useRef(null);
  const hasFamily = family !== null;
  useEffect(() => {
    if (view) {
      lastView.current = view;
      return;
    }
    if (!lastView.current || !hasFamily) return;
    const card = !notice && document.getElementById(`persona-${lastView.current.id}`);
    const target = card || top.current;
    lastView.current = null;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [view, hasFamily, notice]);

  const open = (name, id) => {
    setNotice(null);
    navigate(PATH, { state: { view: { name, id } } });
  };
  const close = () => navigate(PATH, { replace: true });
  const finish = (text) => {
    setNotice({ type: 'ok', text });
    close();
  };

  const putMember = (member) =>
    setFamily((f) => ({
      ...f,
      members: f.members.some((m) => m.id === member.id)
        ? f.members.map((m) => (m.id === member.id ? member : m))
        : [...f.members, member],
    }));

  const added = (member) => {
    putMember(member);
    const stage = member.stageSlug
      ? `en ${stageName(member.stageSlug)}`
      : 'sin etapa: el batallón se va a contactar con vos';
    const text = `Guardamos a ${member.firstName}, ${stage}.`;
    if (member.health) {
      finish(text);
      return;
    }
    setNotice({ type: 'ok', text: `${text} Ahora completá su ficha de salud (paso 2 de 2).` });
    navigate(PATH, { replace: true, state: { view: { name: 'health', id: member.id } } });
  };

  // El botón que se tocó ya no está: sin llevar el foco arriba, se pierde.
  const announce = (text) => {
    setNotice({ type: 'ok', text });
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  const afterConfirm = (text) => async () => {
    await load();
    announce(text);
  };

  const askDeactivate = (person) =>
    setToConfirm({
      url: `/family/members/${person.id}/deactivate`,
      method: 'post',
      title: `¿Dar de baja a ${person.firstName}?`,
      text: `${person.firstName} sale de las listas del batallón y ya no vas a poder corregir sus datos. Se conservan su historial y su ficha de salud, que podés borrar después retirando el permiso. Para borrar todo de forma definitiva, pedíselo al batallón. Si vuelve, lo podés anotar de nuevo con el mismo DNI.`,
      confirmLabel: 'Sí, dar de baja',
      busyLabel: 'Guardando…',
      failText: 'No se pudo dar de baja.',
      onDone: afterConfirm(`Diste de baja a ${person.firstName}.`),
    });

  const askDeleteHealth = (person) =>
    setToConfirm({
      url: `/family/members/${person.id}/health`,
      title: `¿Borrar la ficha de salud de ${person.firstName}?`,
      text: `Retirás tu permiso y se borra toda la ficha. No se puede deshacer.${person.deactivatedAt ? '' : ' Los coordinadores van a ver que falta la ficha.'}`,
      confirmLabel: 'Sí, borrar la ficha',
      busyLabel: 'Borrando…',
      failText: 'No se pudo borrar la ficha.',
      onDone: afterConfirm(`Retiraste el permiso y borramos la ficha de salud de ${person.firstName}.`),
    });

  const renderContent = () => {
    const { account, members, maxMembers } = family;
    const active = members.filter((m) => !m.deactivatedAt);
    const inactive = members.filter((m) => m.deactivatedAt);
    const self = active.find((m) => m.isSelf);
    const person = active.find((m) => m.id === view?.id);
    const full = members.length >= maxMembers;
    // Con el cupo lleno todavía se puede volver a anotar a alguien dado de baja.
    const canAdd = account.canEnroll && (!full || inactive.length > 0);

    if (view?.name === 'account' && account.canEnroll) {
      return (
        <AccountForm
          account={account}
          onCancel={close}
          onSaved={(data) => {
            setFamily(data);
            finish('Guardamos tus datos.');
          }}
        />
      );
    }
    if (view?.name === 'health' && person) {
      return (
        <HealthForm
          key={person.id}
          person={person}
          onCancel={close}
          onSaved={(member) => {
            putMember(member);
            finish(`Guardamos la ficha de salud de ${member.firstName}.`);
          }}
        />
      );
    }
    if (view?.name === 'edit' && person) {
      return (
        <PersonForm
          key={person.id}
          person={person}
          isSelf={person.isSelf}
          account={account}
          onCancel={close}
          onSaved={(member) => {
            putMember(member);
            finish(`Guardamos los datos de ${member.firstName}.`);
          }}
        />
      );
    }
    if ((view?.name === 'child' || (view?.name === 'self' && !self)) && canAdd) {
      return (
        <PersonForm
          key={view.name}
          isSelf={view.name === 'self'}
          account={account}
          onCancel={close}
          onSaved={added}
        />
      );
    }

    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="personas" className="min-w-0">
          <h2 id="personas" className={sectionTitle}>
            Personas anotadas
          </h2>
          {!account.canEnroll && (
            <p className="mt-4 rounded-md border-l-4 border-petrol-600 bg-white px-4 py-3 font-semibold text-petrol-950">
              Esta cuenta es de una persona menor de 18 años. Para anotarte en el batallón, pedile a tu mamá, tu papá o
              tu tutor que cree su propia cuenta y te agregue ahí. Si hay que corregir tus datos, escribile al batallón.
            </p>
          )}
          {account.canEnroll && active.length === 0 && (
            <p className="mt-2 leading-7 text-slate-700">
              Todavía no anotaste a nadie. Tocá “Agregar hijo o hija”: te lleva unos minutos y podés agregar a varios.
            </p>
          )}
          {canAdd && (
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => open('child')} className="public-button-primary min-h-12 gap-2">
                <Plus className="h-5 w-5" aria-hidden="true" />
                Agregar hijo o hija
              </button>
              {!self && (
                <button
                  type="button"
                  onClick={() => open('self')}
                  className="public-button-outline min-h-12 !w-full sm:!w-fit"
                >
                  Anotarme a mí
                </button>
              )}
            </div>
          )}
          {active.length > 0 && (
            <ul className="mt-5 space-y-5">
              {active.map((m) => (
                <PersonCard
                  key={m.id}
                  person={m}
                  onEdit={() => open('edit', m.id)}
                  onHealth={() => open('health', m.id)}
                  onDeleteHealth={() => askDeleteHealth(m)}
                  onDeactivate={() => askDeactivate(m)}
                  onChanged={putMember}
                />
              ))}
            </ul>
          )}
          {account.canEnroll && full && (
            <p className="mt-4 text-slate-700">
              Llegaste al máximo de {maxMembers} personas por cuenta, contando las dadas de baja.
              {inactive.length > 0 && ' Solo podés volver a anotar a alguien dado de baja.'} Si necesitás anotar a alguien
              más, comunicate con el batallón.
            </p>
          )}
          {inactive.length > 0 && (
            <div className="mt-8 border-t border-slate-200 pt-5">
              <h3 className="font-bold text-petrol-900">Dadas de baja</h3>
              <ul className="mt-2 space-y-2 text-slate-700">
                {inactive.map((m) => (
                  <li key={m.id} className="[overflow-wrap:anywhere]">
                    <p className="font-semibold">
                      {m.firstName} {m.lastName}
                    </p>
                    {m.healthUpdatedAt && (
                      <button
                        type="button"
                        onClick={() => askDeleteHealth(m)}
                        className="min-h-11 text-left font-bold text-petrol-900 underline underline-offset-4"
                      >
                        Retirar el permiso y borrar su ficha de salud<span className="sr-only"> ({m.firstName})</span>
                      </button>
                    )}
                    {hasPhotoConsent(m) && (
                      <PhotoConsent
                        person={m}
                        onChanged={(member) => {
                          putMember(member);
                          announce(`Retiraste la autorización de fotos de ${member.firstName}.`);
                        }}
                      />
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-slate-600">
                No aparecen en las listas. Si alguien vuelve, anotalo otra vez con el mismo DNI. Para borrar sus datos de
                forma definitiva, pedíselo al batallón.
              </p>
            </div>
          )}
        </section>
        <AccountCard account={account} onEdit={() => open('account')} />
      </div>
    );
  };

  return (
    <>
      <Seo title="Mi familia" noindex />
      <PageBand back="/" backLabel="Volver al sitio" title="Mi familia" />
      <div className="container-app py-8 sm:py-12">
        <div ref={top} id={notice ? 'aviso-familia' : undefined} tabIndex={-1} className="scroll-mt-20 !outline-none">
          {notice && <Notice type={notice.type}>{notice.text}</Notice>}
        </div>
        <ListState items={family} failed={failed} load={load}>
          {family && renderContent()}
        </ListState>
      </div>
      <DeleteDialog target={toConfirm} onClose={() => setToConfirm(null)} onDeleted={toConfirm?.onDone} />
    </>
  );
}
