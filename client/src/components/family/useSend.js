import { createContext, useContext, useMemo } from 'react';
import { api } from '../../services/api.js';

/** Id de la cuenta con la que se abrió la pantalla. */
export const FamilyUser = createContext(null);

const CHANGED =
  'En otra pestaña se abrió otra cuenta, así que no enviamos nada. Volvé a ingresar con la tuya en esa pestaña y tocá el botón otra vez.';

/**
 * Manda un cambio solo si la sesión sigue siendo la de esa cuenta. Si en otra pestaña entró otra persona,
 * el navegador ya usa su sesión y lo escrito acá terminaría en su familia.
 */
export async function sendAs(userId, method, url, body) {
  const { data } = await api.get('/auth/me');
  // Con forma de respuesta: la muestran igual los formularios y los diálogos.
  if (data.user.id !== userId) throw Object.assign(new Error(), { response: { status: 409, data: { message: CHANGED } } });
  return api[method](url, body);
}

export function useSend() {
  const userId = useContext(FamilyUser);
  return useMemo(() => sendAs.bind(null, userId), [userId]);
}
