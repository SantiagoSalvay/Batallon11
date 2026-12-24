import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// text-base: con menos de 16px, el iPhone hace zoom al tocar el campo.
export const fieldClass =
  'min-h-12 w-full rounded-md border border-slate-500 bg-white px-4 py-3 text-base text-petrol-950 aria-[invalid=true]:border-red-700 aria-[invalid=true]:bg-red-50';
export const labelClass = 'mb-1.5 block text-sm font-semibold text-petrol-950';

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
        className={`${fieldClass} pr-14`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-md text-slate-600 hover:text-petrol-900"
      >
        {visible ? (
          <EyeOff className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Eye className="h-5 w-5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
