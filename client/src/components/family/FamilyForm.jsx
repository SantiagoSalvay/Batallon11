import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Field, FormError, gridClass, legendClass } from '../AccessFields.jsx';

/** Marco de los formularios de "Mi familia". `form` es lo que devuelve useForm. */
export function FamilyForm({ form, title, intro, saveLabel, onCancel, children }) {
  const heading = useRef(null);

  useEffect(() => {
    heading.current.focus({ preventScroll: true });
    // En el paso 2, arriba está el aviso de que el paso 1 se guardó: tiene que verse.
    const start = document.getElementById('aviso-familia') ?? heading.current.closest('section');
    start.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, []);

  return (
    <section className="mx-auto max-w-2xl scroll-mt-20">
      <button
        type="button"
        onClick={onCancel}
        className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-slate-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver sin guardar
      </button>
      <form {...form.formProps} className="public-card rounded-lg p-4 sm:p-8">
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-serif text-2xl font-bold text-petrol-900 !outline-none [overflow-wrap:anywhere] sm:text-3xl"
        >
          {title}
        </h2>
        {intro && <p className="mt-2 leading-7 text-slate-700">{intro}</p>}
        <div className="mt-7 space-y-8">{children}</div>
        <FormError>{form.formError}</FormError>
        <button
          className="public-button-primary mt-7 min-h-12 w-full disabled:cursor-wait disabled:opacity-70 sm:w-auto"
          disabled={form.sending}
        >
          {form.sending ? 'Guardando…' : saveLabel}
        </button>
      </form>
    </section>
  );
}

export function EmergencyFields({ bind }) {
  return (
    <fieldset aria-describedby="emergencia-ayuda">
      <legend className={legendClass}>Contacto de emergencia (opcional)</legend>
      <p id="emergencia-ayuda" className="-mt-1 mb-4 text-sm text-slate-700">
        Otra persona, además del adulto de la cuenta, a quien podamos llamar. Si completás un dato, completá los tres.
      </p>
      <div className={gridClass}>
        <Field {...bind('emergency.name')} required={false} label="Nombre y apellido del contacto" autoComplete="off" />
        <Field
          {...bind('emergency.relationship')}
          required={false}
          label="Vínculo"
          hint="Por ejemplo: abuela, tío, vecina."
          autoComplete="off"
        />
        <Field
          {...bind('emergency.phone')}
          required={false}
          label="Celular del contacto"
          hint="Con la característica."
          type="tel"
          autoComplete="off"
        />
      </div>
    </fieldset>
  );
}
