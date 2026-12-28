import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// text-base: con menos de 16px, el iPhone hace zoom al tocar el campo.
export const fieldClass =
  'min-h-12 w-full rounded-md border border-slate-500 bg-white px-[min(1rem,5vw)] py-3 text-base text-petrol-950 aria-[invalid=true]:border-red-700 aria-[invalid=true]:bg-red-50 [.page-dark_&]:border-slate-400 [.page-dark_&]:bg-noche-950 [.page-dark_&]:[color-scheme:dark] [.page-dark_&]:aria-[invalid=true]:border-red-300 [.page-dark_&]:aria-[invalid=true]:bg-noche-950';
export const labelClass = 'mb-1.5 block text-sm font-semibold text-petrol-950';
export const legendClass = 'mb-4 w-full border-b border-slate-200 pb-2 font-serif text-lg font-bold text-petrol-900';
export const gridClass = 'grid grid-cols-1 gap-5 sm:grid-cols-2';
export const linkClass = 'font-bold text-petrol-600 underline underline-offset-4 hover:text-petrol-900 [.page-dark_&]:text-petrol-300';
/** Para un enlace suelto: que se pueda tocar con comodidad. */
export const tapLinkClass = `inline-block py-3 ${linkClass}`;

export function PasswordInput({ id, ...props }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={id}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck="false"
        {...props}
        className={`${fieldClass} !pr-32`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        className="absolute inset-y-0 right-0 flex min-w-12 items-center gap-1.5 rounded-md px-3 text-sm font-bold text-petrol-600 hover:text-petrol-900 [.page-dark_&]:text-petrol-300"
      >
        {visible ? (
          <EyeOff className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Eye className="h-5 w-5" aria-hidden="true" />
        )}
        {visible ? 'Ocultar' : 'Mostrar'}
      </button>
    </div>
  );
}

export function FieldError({ id, className = '', children }) {
  if (!children) return null;
  return (
    <p id={`${id}-error`} className={`mt-1.5 text-sm font-semibold text-red-800 [.page-dark_&]:text-red-300 ${className}`}>
      {children}
    </p>
  );
}

export function Field({ id, label, hint, error, wide = false, as: Input = 'input', ...props }) {
  const describedBy = [hint && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <Input
        id={id}
        name={id}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={fieldClass}
        {...props}
      />
      {hint && (
        <p id={`${id}-ayuda`} className="mt-1.5 text-sm text-slate-600">
          {hint}
        </p>
      )}
      <FieldError id={id}>{error}</FieldError>
    </div>
  );
}

/** Pestaña nueva: salir de la página haría perder lo escrito. */
export function NewTabLink({ to, children }) {
  return (
    <a href={to} target="_blank" rel="noopener" className={tapLinkClass}>
      {children} (se abre en otra pestaña)
    </a>
  );
}

export function Consent({ id, label, error, children, ...props }) {
  return (
    <div className="mt-5">
      <label className="flex min-h-12 cursor-pointer gap-3 py-2 font-semibold text-petrol-950">
        <input
          id={id}
          name={id}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ''}`}
          className="h-7 w-7 shrink-0 accent-petrol-600 [.page-dark_&]:accent-sol"
          {...props}
        />
        {label}
      </label>
      <div id={`${id}-ayuda`} className="ml-10 text-sm leading-6 text-slate-700">
        {children}
      </div>
      <FieldError id={id} className="ml-10">
        {error}
      </FieldError>
    </div>
  );
}

/** Falla general de un formulario. El contenedor siempre está: así el lector de pantalla la anuncia. */
export function FormError({ children }) {
  return (
    <div role="alert">
      {children && (
        <p className="mt-6 rounded-md border-l-4 border-rojo bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {children}
        </p>
      )}
    </div>
  );
}
