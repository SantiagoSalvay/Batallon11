import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { Camera, Plus } from 'lucide-react';
import { IDENTITY_REASONS, nextStep, stageName } from '../lib/family.js';
import { DeleteDialog, ListState } from '../components/admin/AdminUi.jsx';
import HealthForm from '../components/family/HealthForm.jsx';
import PersonCard, { hasPhotoConsent, PhotoConsent } from '../components/family/PersonCard.jsx';
import PersonForm from '../components/family/PersonForm.jsx';
import { sendAs } from '../components/family/useSend.js';
import LEGAL from '../../../shared/legal.json';

/** Lo que falta para poder anotar, con el botón que abre ese formulario. */
function MissingStep({ step, identity, first, onOpen }) {
  const isAccount = step === 'account';
  const { reason } = identity;
  let title = 'Falta mostrar tu DNI';
  if (isAccount) title = 'Para anotar a tu hijo o hija, primero faltan tus datos';
  else if (identity.status === 'OTRA_FOTO') title = 'Necesitamos otra foto de tu DNI';

  return (
    <section aria-labelledby="paso-que-falta" className="mb-8 rounded-md border-l-4 border-petrol-600 bg-white p-[min(1rem,5vw)] sm:p-6">
      <h3 id="paso-que-falta" className="font-serif text-xl font-bold text-petrol-900">
        {title}
        {!isAccount && first && ' (paso 2 de 3)'}
      </h3>
      {isAccount ? (
        <>
          <p className="mt-2 leading-7 text-slate-700">Son tres pasos. Tocá el botón y te vamos llevando:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-6 leading-7 text-slate-700">
            <li>Tus datos.</li>
            <li>Tu DNI.</li>
            <li>Los datos de tu hijo o hija.</li>
          </ol>
        </>
      ) : (
        <p className="mt-2 leading-7 text-slate-700">
          {reason && `${IDENTITY_REASONS[reason]} `}
          Para agregar personas, mandá una foto de tu DNI o elegí mostrarlo en persona.
        </p>
      )}
      <button type="button" onClick={onOpen} className="public-button-primary mt-5 w-full gap-2 sm:w-auto">
        {isAccount ? (
          <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
        ) : (
          <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
        )}
        {isAccount ? 'Agregar hijo o hija' : 'Mostrar mi DNI'}
      </button>
    </section>
  );
}

export default function FamilyPage() {
  const { userId, family, putMember, failed, load, view, open, close, finish } = useOutletContext();
  const [toConfirm, setToConfirm] = useState(null);

  const added = (member) => {
    putMember(member);
    const stage = member.stageSlug
      ? `en ${stageName(member.stageSlug)}`
      : 'sin etapa: el batallón se va a contactar con vos';
    const text = `Guardamos a ${member.firstName}, ${stage}.`;
    if (member.health) finish(text);
    else finish(`${text} Ahora completá su ficha de salud: es lo último.`, { name: 'health', id: member.id });
  };

  const afterConfirm = (text) => async () => {
    await load();
    finish(text);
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

  const renderContent = () => {
    const { account, identity, members, maxMembers } = family;
    const active = members.filter((m) => !m.deactivatedAt);
    const inactive = members.filter((m) => m.deactivatedAt);
    const self = active.find((m) => m.isSelf);
    const person = active.find((m) => m.id === view?.id);
    const full = members.length >= maxMembers;
    // Con el cupo lleno todavía se puede volver a anotar a alguien dado de baja.
    const canAdd = LEGAL.registroAbierto && account.canAdd && (!full || inactive.length > 0);
    const step = LEGAL.registroAbierto && nextStep(family);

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
          first={members.length === 0}
          onSaved={added}
        />
      );
    }

    return (
      <>
        {!LEGAL.registroAbierto && account.canEnroll && (
          <p className="mb-8 rounded-md border-l-4 border-petrol-600 bg-white px-4 py-3 font-semibold text-petrol-950">
            El registro todavía no está abierto. Cuando abra, vas a poder agregar a tus hijos e hijas desde acá.
          </p>
        )}
        {(step === 'account' || step === 'identity') && (
          <MissingStep step={step} identity={identity} first={members.length === 0} onOpen={() => open(step)} />
        )}
        {!account.canEnroll && (
          <p className="rounded-md border-l-4 border-petrol-600 bg-white px-4 py-3 font-semibold text-petrol-950">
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
                      className="min-h-12 text-left font-bold text-petrol-900 underline underline-offset-4"
                    >
                      Retirar el permiso y borrar su ficha de salud<span className="sr-only"> ({m.firstName})</span>
                    </button>
                  )}
                  {hasPhotoConsent(m) && (
                    <PhotoConsent
                      person={m}
                      onChanged={(member) => {
                        putMember(member);
                        finish(`Retiraste la autorización de fotos de ${member.firstName}.`);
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
        {/* Solo en la lista: los formularios tienen su propio diálogo. */}
        <DeleteDialog target={toConfirm} onClose={() => setToConfirm(null)} onDeleted={toConfirm?.onDone} />
      </>
    );
  };

  return (
    <ListState items={family} failed={failed} load={load}>
      {family && renderContent()}
    </ListState>
  );
}
