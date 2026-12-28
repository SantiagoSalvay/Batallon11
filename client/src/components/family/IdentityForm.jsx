import { useEffect, useState } from 'react';
import { IdCard } from 'lucide-react';
import { familyErrorMessage, validateIdentity } from '../../lib/family.js';
import { shrinkDniPhoto } from '../../lib/shrinkImage.js';
import { Consent, FieldError, legendClass, NewTabLink } from '../AccessFields.jsx';
import { FamilyForm } from './FamilyForm.jsx';
import { useForm } from './useForm.js';
import { useSend } from './useSend.js';

const ACCEPT = 'image/jpeg,image/png,image/webp';

/** Vista previa del archivo elegido: la memoria se libera al cambiarlo y al salir. */
function Preview({ file }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return (
    url && (
      <figure className="mt-4">
        <img src={url} alt="Vista previa de la foto de tu DNI" className="max-h-96 w-full rounded-md bg-papel object-contain" />
        <figcaption className="mt-2 text-sm text-slate-700">
          Mirá que se lean bien los datos y el código. Si no, sacá otra.
        </figcaption>
      </figure>
    )
  );
}

/** `first`: es el segundo de los tres pasos. Sin `onInPerson`, ya había elegido mostrarlo en persona. */
export default function IdentityForm({ first, onInPerson, confirm, onSaved, onCancel }) {
  const send = useSend();
  const [preparing, setPreparing] = useState(false);
  const form = useForm(
    { photo: null, consent: false },
    {
      validate: validateIdentity,
      send: async ({ photo }) => {
        const body = new FormData();
        // Nombre fijo: el original puede traer datos personales.
        body.append('photo', photo, 'dni');
        body.append('consent', 'true');
        onSaved((await send('post', '/identity/photo', body)).data.identity);
      },
      failText: familyErrorMessage,
    }
  );
  const { data, errors, set, setError, bindCheck } = form;

  const pick = async (e) => {
    const input = e.target;
    const [file] = input.files;
    // Permite volver a elegir el mismo archivo.
    input.value = '';
    if (!file || preparing) return;
    setPreparing(true);
    try {
      set('photo', await shrinkDniPhoto(file));
    } catch (err) {
      setError('photo', err.message);
    }
    setPreparing(false);
  };

  const fileProps = {
    type: 'file',
    accept: ACCEPT,
    onChange: pick,
    'aria-describedby': `photo-estado consejos${errors.photo ? ' photo-error' : ''}`,
    className: 'peer sr-only',
  };
  const buttonClass =
    'panel-accion !min-h-12 w-full cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-petrol-600 [.page-dark_&]:peer-focus-visible:outline-sol';

  let state = 'Todavía no elegiste ninguna foto.';
  if (preparing) state = 'Preparando la foto…';
  else if (data.photo) state = 'Foto lista para enviar.';

  return (
    <FamilyForm
      form={form}
      title="Mostranos tu DNI"
      intro={`${first ? 'Paso 2 de 3. ' : ''}Necesitamos una foto de tu DNI. Solo del tuyo: nunca mandes el DNI de un chico o una chica.`}
      saveLabel="Enviar la foto"
      busyLabel="Enviando la foto…"
      disabled={preparing}
      onCancel={onCancel}
      confirm={confirm}
    >
      {onInPerson && (
        <div className="rounded-md bg-papel p-4">
          <p className="text-slate-700">¿No podés o no querés mandar la foto? No hay problema.</p>
          <button type="button" onClick={onInPerson} className="public-button-outline mt-3 !w-full sm:!w-fit">
            <IdCard className="h-5 w-5" aria-hidden="true" />
            Prefiero mostrarlo en persona
          </button>
        </div>
      )}
      <fieldset>
        <legend className={legendClass}>La foto</legend>
        <ul id="consejos" className="list-disc space-y-1 pl-5 leading-7 text-slate-700">
          <li>
            Sacale una foto <strong>al lado que tiene el código</strong>. En la mayoría es el frente (el rectángulo de
            rayitas y puntitos). Si tu DNI es el nuevo, con chip, es la parte de atrás (el cuadrado QR).
          </li>
          <li>Que se vea el DNI completo, con sus cuatro puntas.</li>
          <li>Sin reflejos ni sombras: probá cerca de una ventana y sin flash.</li>
          <li>Enfocada: el código se tiene que distinguir bien.</li>
          <li>Si todavía tenés la libreta vieja, no mandes foto: mostrala en persona.</li>
        </ul>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {/* Con pantalla táctil van los dos: algunos celulares, si no se pide la cámara, solo ofrecen la galería. */}
          <div className="relative hidden [@media(pointer:coarse)]:block">
            <input id="photo-camara" capture="environment" {...fileProps} />
            <label htmlFor="photo-camara" className={buttonClass}>
              Sacar una foto
            </label>
          </div>
          <div className="relative">
            <input id="photo" aria-invalid={errors.photo ? true : undefined} {...fileProps} />
            <label htmlFor="photo" className={buttonClass}>
              {data.photo ? 'Elegir otra foto' : 'Elegir una foto'}
            </label>
          </div>
        </div>
        <p id="photo-estado" role="status" className="mt-3 text-sm font-semibold text-slate-700">
          {state}
        </p>
        <div role="alert">
          <FieldError id="photo">{errors.photo}</FieldError>
        </div>
        {data.photo && <Preview file={data.photo} />}
      </fieldset>

      <fieldset>
        <legend className={legendClass}>Tu permiso</legend>
        <div className="space-y-2 rounded-md bg-papel p-4 text-sm leading-6 text-slate-700">
          <p>
            <strong>Para qué es:</strong> para comprobar que sos una persona adulta y que tus datos coinciden.
          </p>
          <p>
            <strong>Quién la ve:</strong> solo la administración del sitio. Los coordinadores no la ven.
          </p>
          <p>
            <strong>Cuándo se borra:</strong> cuando la revisamos. Si nadie la revisa en 30 días, la descartamos y te pedimos
            otra.
          </p>
          <p>
            <NewTabLink to="/privacidad">Leé la política de privacidad</NewTabLink>
          </p>
        </div>
        <Consent {...bindCheck('consent')} required label="Acepto que el batallón use la foto de mi DNI para verificar mi identidad.">
          Si preferís no mandarla, podés mostrar tu DNI en persona.
        </Consent>
      </fieldset>
    </FamilyForm>
  );
}
