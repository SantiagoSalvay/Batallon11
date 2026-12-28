import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { Pencil } from 'lucide-react';
import { DeleteDialog, ListState } from '../../components/admin/AdminUi.jsx';
import AccountForm from '../../components/family/AccountForm.jsx';
import IdentityCard from '../../components/family/IdentityCard.jsx';
import IdentityForm from '../../components/family/IdentityForm.jsx';
import { formatBirthDate, formatDni } from '../../components/family/format.js';
import { sendAs } from '../../components/family/useSend.js';
import GoogleButton from '../../components/GoogleButton.jsx';
import LEGAL from '../../../../shared/legal.json';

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
    <section aria-labelledby="tus-datos" className="public-card rounded-lg p-[min(1rem,5vw)] sm:p-6">
      <h3 id="tus-datos" className="font-serif text-xl font-bold text-petrol-900">
        Tu cuenta
      </h3>
      {LEGAL.registroAbierto && account.needsData && (
        <p className="mt-2 leading-7 text-slate-700">Faltan tus datos. Son necesarios para anotar a tus hijos e hijas.</p>
      )}
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="font-semibold text-petrol-950 [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
      {account.canEnroll && (LEGAL.registroAbierto || !account.needsData) && (
        <button
          type="button"
          onClick={onEdit}
          className={`mt-5 w-full sm:w-auto ${account.needsData ? 'public-button-primary gap-2' : 'panel-accion'}`}
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
          {account.needsData ? 'Completar mis datos' : 'Corregir mis datos'}
        </button>
      )}
      {!account.googleLinked && (
        <div className="mt-4 empty:hidden sm:max-w-sm">
          <GoogleButton intent="link" userId={userId} />
        </div>
      )}
    </section>
  );
}

export default function MyDataPage() {
  const { userId, family, setFamily, failed, load, view, open, close, finish, finishStep } = useOutletContext();
  const [toConfirm, setToConfirm] = useState(null);

  const saveIdentity = (identity) => {
    const next = { ...family, account: { ...family.account, canAdd: true }, identity };
    setFamily(next);
    return next;
  };

  const askInPerson = () => {
    let saved;
    setToConfirm({
      run: async () => {
        saved = saveIdentity((await sendAs(userId, 'post', '/identity/in-person', {})).data.identity);
      },
      title: '¿Mostrar tu DNI en persona?',
      text: `Se lo mostrás a la administración del batallón cuando te acerques.${family.identity.method === 'FOTO' ? ' La foto que mandaste se borra.' : ''} Si cambiás de idea, podés subir la foto más adelante.`,
      safe: true,
      confirmLabel: 'Sí, en persona',
      cancelLabel: 'Volver',
      busyLabel: 'Guardando…',
      failText: 'No se pudo guardar.',
      onDone: () => finishStep('Listo: vas a mostrar tu DNI en persona.', saved),
    });
  };

  const renderContent = () => {
    const { account, identity, members } = family;
    const { needsData = false } = account;
    const showIdentity = LEGAL.registroAbierto && account.canEnroll && !needsData;
    const verified = identity.status === 'VERIFICADA';

    if (view?.name === 'account' && account.canEnroll && (LEGAL.registroAbierto || !needsData)) {
      return (
        <AccountForm
          account={account}
          identity={identity}
          onCancel={close}
          onSaved={(data) => {
            setFamily(data);
            if (needsData) {
              finishStep('Guardamos tus datos.', data);
              return;
            }
            const again = identity.status !== 'FALTA' && data.identity.status === 'FALTA';
            finish(
              `Guardamos tus datos.${again ? ' Como cambiaron, tenés que mostrar tu DNI de nuevo: elegí cómo acá abajo.' : ''}`
            );
          }}
        />
      );
    }
    if (view?.name === 'identity' && showIdentity && !verified) {
      return (
        <IdentityForm
          first={members.length === 0}
          onInPerson={identity.method === 'EN_PERSONA' && identity.status === 'EN_REVISION' ? null : askInPerson}
          confirm={{ target: toConfirm, onClose: () => setToConfirm(null) }}
          onCancel={close}
          onSaved={(next) => finishStep('Recibimos la foto de tu DNI.', saveIdentity(next))}
        />
      );
    }

    const identityCard = showIdentity && (
      <IdentityCard identity={identity} onPhoto={() => open('identity')} onInPerson={askInPerson} />
    );
    return (
      <div className="space-y-8">
        {!verified && identityCard}
        <AccountCard userId={userId} account={account} onEdit={() => open('account')} />
        {verified && identityCard}
        {/* Solo en la lista: los formularios tienen su propio diálogo. */}
        <DeleteDialog target={toConfirm} onClose={() => setToConfirm(null)} onDeleted={toConfirm?.onDone} />
      </div>
    );
  };

  return (
    <ListState items={family} failed={failed} load={load}>
      {family && renderContent()}
    </ListState>
  );
}
