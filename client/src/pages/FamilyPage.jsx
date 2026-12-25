import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Pencil, Plus } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { GOOGLE_LINK_MESSAGES, stageName } from '../lib/family.js';
import { DeleteDialog, ListState, Notice } from '../components/admin/AdminUi.jsx';
import AccountForm from '../components/family/AccountForm.jsx';
import HealthForm from '../components/family/HealthForm.jsx';
import IdentityCard from '../components/family/IdentityCard.jsx';
import IdentityForm from '../components/family/IdentityForm.jsx';
import PersonCard, { hasPhotoConsent, PhotoConsent } from '../components/family/PersonCard.jsx';
import PersonForm from '../components/family/PersonForm.jsx';
import { formatBirthDate, formatDni } from '../components/family/format.js';
import { FamilyUser, sendAs } from '../components/family/useSend.js';
import GoogleButton from '../components/GoogleButton.jsx';
import { PageBand } from '../components/SectionHeader.jsx';
import Seo from '../components/Seo.jsx';
import LEGAL from '../../../shared/legal.json';

const PATH = '/mi-familia';
const sectionTitle = 'font-serif text-2xl font-bold text-petrol-900';

function AccountCard({ userId, account, onEdit }) {
  const rows = [
    ['Nombre y apellido', `${account.firstName} ${account.lastName}`.trim() || 'Sin cargar'],
    ['Email', account.email],
    ...(account.needsData
      ? []
      : [
          ['Celular', account.phone],
          ['DNI', formatDni(account.dni)],
          ['Fecha de nacimiento', formatBirthDate(account.birthDate)],
          ['Dirección', account.address],
        ]),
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
      {account.canEnroll && (LEGAL.registroAbierto || !account.needsData) && (
        <button type="button" onClick={onEdit} className="panel-accion mt-5 w-full">
          <Pencil className="h-4 w-4" aria-hidden="true" />
          {account.needsData ? 'Completar mis datos' : 'Corregir mis datos'}
        </button>
      )}
      {!account.googleLinked && (
        <div className="mt-4 empty:hidden">
          <GoogleButton intent="link" userId={userId} />
        </div>
      )}
    </section>
  );
}

export default function FamilyPage() {
  const { user, refresh } = useAuth();
  // La cuenta con la que se abrió: useSend no manda nada si la sesión pasó a ser de otra.
  const [userId] = useState(user.id);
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
  // Uno ya cerrado puede quedar en el historial: `closed` lo saltea.
  const closed = useRef(new Set());
  const closing = useRef(null);
  const raw = state?.view ?? null;
  const isClosed = raw !== null && closed.current.has(raw.key);
  const view = isClosed ? null : raw;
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

  useEffect(() => {
    if (isClosed) navigate(-1);
  }, [isClosed, navigate]);

  const viewKey = raw?.key ?? null;
  useEffect(() => {
    // Recién cuando la dirección ya cambió: antes, el efecto de arriba desharía el paso siguiente.
    if (closing.current === null || closing.current === viewKey) return;
    closed.current.add(closing.current);
    closing.current = null;
  }, [viewKey]);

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
    navigate(PATH, { state: { view: { name, id, key: Date.now() } } });
  };
  const close = () => {
    closing.current = view.key;
    navigate(PATH, { replace: true });
  };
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
    closing.current = view.key;
    navigate(PATH, { replace: true, state: { view: { name: 'health', id: member.id, key: Date.now() } } });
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
      run: () => sendAs(userId, 'post', `/family/members/${person.id}/deactivate`),
      title: `¿Dar de baja a ${person.firstName}?`,
      text: `${person.firstName} sale de las listas del batallón y ya no vas a poder corregir sus datos. Se conservan su historial y su ficha de salud, que podés borrar después retirando el permiso. Para borrar todo de forma definitiva, pedíselo al batallón. Si vuelve, lo podés anotar de nuevo con el mismo DNI.`,
      confirmLabel: 'Sí, dar de baja',
      busyLabel: 'Guardando…',
      failText: 'No se pudo dar de baja.',
      onDone: afterConfirm(`Diste de baja a ${person.firstName}.`),
    });

  const askDeleteHealth = (person) =>
    setToConfirm({
      run: () => sendAs(userId, 'delete', `/family/members/${person.id}/health`),
      title: `¿Borrar la ficha de salud de ${person.firstName}?`,
      text: `Retirás tu permiso y se borra toda la ficha. No se puede deshacer.${person.deactivatedAt ? '' : ' Los coordinadores van a ver que falta la ficha.'}`,
      confirmLabel: 'Sí, borrar la ficha',
      busyLabel: 'Borrando…',
      failText: 'No se pudo borrar la ficha.',
      onDone: afterConfirm(`Retiraste el permiso y borramos la ficha de salud de ${person.firstName}.`),
    });

  const setIdentity = (identity) => setFamily((f) => ({ ...f, account: { ...f.account, canAdd: true }, identity }));

  const askInPerson = () =>
    setToConfirm({
      run: async () => setIdentity((await sendAs(userId, 'post', '/identity/in-person', {})).data.identity),
      title: '¿Mostrar tu DNI en persona?',
      text: `Se lo mostrás a la administración del batallón cuando te acerques.${family.identity.method === 'FOTO' ? ' La foto que mandaste se borra.' : ''} Si cambiás de idea, podés subir la foto más adelante.`,
      safe: true,
      confirmLabel: 'Sí, en persona',
      cancelLabel: 'Volver',
      busyLabel: 'Guardando…',
      failText: 'No se pudo guardar.',
      onDone: () => announce('Listo: vas a mostrar tu DNI en persona. Ya podés agregar a tus hijos e hijas.'),
    });

  const renderContent = () => {
    const { account, identity, members, maxMembers } = family;
    const { needsData = false } = account;
    const canVerify = LEGAL.registroAbierto && account.canEnroll && !needsData && identity.status !== 'VERIFICADA';
    const active = members.filter((m) => !m.deactivatedAt);
    const inactive = members.filter((m) => m.deactivatedAt);
    const self = active.find((m) => m.isSelf);
    const person = active.find((m) => m.id === view?.id);
    const full = members.length >= maxMembers;
    // Con el cupo lleno todavía se puede volver a anotar a alguien dado de baja.
    const canAdd = LEGAL.registroAbierto && account.canAdd && (!full || inactive.length > 0);

    if (view?.name === 'account' && account.canEnroll && (LEGAL.registroAbierto || !needsData)) {
      return (
        <AccountForm
          account={account}
          identity={identity}
          onCancel={close}
          onSaved={(data) => {
            setFamily(data);
            if (needsData) {
              finish('Guardamos tus datos. Ahora falta tu DNI (paso 2 de 3): elegí cómo mostrarlo.');
              return;
            }
            const again = identity.status !== 'FALTA' && data.identity.status === 'FALTA';
            finish(`Guardamos tus datos.${again ? ' Como cambiaron, hay que verificar tu identidad de nuevo.' : ''}`);
          }}
        />
      );
    }
    if (view?.name === 'identity' && canVerify) {
      return (
        <IdentityForm
          onCancel={close}
          onSaved={(next) => {
            setIdentity(next);
            finish('Recibimos la foto de tu DNI. Ya podés agregar a tus hijos e hijas.');
          }}
        />
      );
    }
    if (view?.name === 'health' && person && LEGAL.registroAbierto) {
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
        <div className="min-w-0">
          {!LEGAL.registroAbierto && account.canEnroll && (
            <p className="mb-8 rounded-md border-l-4 border-petrol-600 bg-white px-4 py-3 font-semibold text-petrol-950">
              El registro todavía no está abierto. Cuando abra, vas a poder agregar a tus hijos e hijas desde acá.
            </p>
          )}
          {LEGAL.registroAbierto && account.canEnroll && !needsData && (
            <IdentityCard identity={identity} onPhoto={() => open('identity')} onInPerson={askInPerson} />
          )}
          <section aria-labelledby="personas">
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
                Todavía no anotaste a nadie.
                {canAdd && ' Tocá “Agregar hijo o hija”: te lleva unos minutos y podés agregar a varios.'}
              </p>
            )}
            {LEGAL.registroAbierto && needsData && (
              <>
                <p className="mt-2 leading-7 text-slate-700">
                  Ya entraste. Cuando quieras anotar a tu primer hijo o hija, te vamos a pedir tus datos, tu DNI y los suyos.
                </p>
                <button
                  type="button"
                  onClick={() => open('account')}
                  className="public-button-primary mt-5 min-h-12 gap-2"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  Agregar hijo o hija
                </button>
              </>
            )}
            {LEGAL.registroAbierto && account.canEnroll && !needsData && !account.canAdd && (
              <p className="mt-2 leading-7 text-slate-700">
                Para agregar personas, primero mandá la foto de tu DNI o elegí mostrarlo en persona.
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
        </div>
        <AccountCard userId={userId} account={account} onEdit={() => open('account')} />
        {/* Solo en la lista: los formularios tienen su propio diálogo. */}
        <DeleteDialog target={toConfirm} onClose={() => setToConfirm(null)} onDeleted={toConfirm?.onDone} />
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
          <FamilyUser.Provider value={userId}>{family && renderContent()}</FamilyUser.Provider>
        </ListState>
      </div>
    </>
  );
}
