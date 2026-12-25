import { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api.js';

/**
 * Formulario con los errores al lado de cada campo. Las claves de `data` son los ids de los campos
 * y los nombres con los que el servidor devuelve los errores ("emergency.phone").
 * Si `send` falla, lo escrito queda en pantalla.
 */
export function useForm(initial, { validate, send, failText }) {
  const form = useRef(null);
  const [data, setData] = useState(initial);
  const [start] = useState(data);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [sending, setSending] = useState(false);
  // Cambia en cada envío con errores: vuelve a llevar el foco aunque sean los mismos.
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    const first = failure && form.current?.querySelector('[aria-invalid]');
    if (first) (first.matches('fieldset') ? first.querySelector('input') : first).focus();
  }, [failure]);

  const setError = (name, message) => setErrors((current) => ({ ...current, [name]: message }));
  const set = (name, value) => {
    setData((d) => ({ ...d, [name]: value }));
    setError(name, undefined);
  };
  const change = ({ target: { name, type, checked, value } }) => set(name, type === 'checkbox' ? checked : value);

  const showErrors = (next) => {
    setErrors(next);
    setFailure({});
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setFormError(null);
    const invalid = validate(data);
    if (Object.keys(invalid).length) {
      showErrors(invalid);
      return;
    }
    setErrors({});
    setSending(true);
    try {
      // Garantiza que la cookie CSRF exista antes de un POST que la exige.
      await api.get('/auth/prepare').catch(() => {});
      await send(data);
    } catch (err) {
      const list = err.fields ?? (err.response?.status === 400 ? (err.response.data?.errors ?? []) : []);
      const isVisible = ({ field }) => document.getElementById(field);
      const hidden = list.filter((item) => !isVisible(item));
      if (!list.length) setFormError(failText(err));
      else if (hidden.length) setFormError(hidden.map((item) => item.message).join(' '));
      showErrors(Object.fromEntries(list.filter(isVisible).map(({ field, message }) => [field, message])));
      setSending(false);
    }
  };

  return {
    data,
    setData,
    set,
    setError,
    dirty: Object.keys(data).some((key) => data[key] !== start[key]),
    errors,
    change,
    formError,
    sending,
    formProps: { ref: form, onSubmit: submit, noValidate: true },
    bind: (id) => ({ id, value: data[id], onChange: change, error: errors[id] }),
    bindCheck: (id) => ({ id, checked: data[id], onChange: change, error: errors[id] }),
  };
}
