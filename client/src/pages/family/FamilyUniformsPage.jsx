import { useCallback, useEffect, useState } from 'react';
import { Shirt } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { UNIFORMS_SOON } from '../../lib/uniforms.js';
import { api } from '../../services/api.js';

export default function FamilyUniformsPage() {
  const { refresh } = useAuth();
  const [uniforms, setUniforms] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setUniforms((await api.get('/uniforms')).data);
    } catch (err) {
      // Sin sesión, MemberRoute lleva al ingreso.
      if (err.response?.status === 401) await refresh();
      setFailed(true);
    }
  }, [refresh]);

  useEffect(() => {
    load();
  }, [load]);

  if (failed) {
    return (
      <div className="panel-vacio" role="alert">
        <p className="text-lg font-bold text-petrol-900">No pudimos cargar esta sección.</p>
        <p className="mt-2 text-slate-700">Revisá tu conexión a internet y tocá el botón.</p>
        <button type="button" onClick={load} className="public-button-primary mt-5">
          Probar de nuevo
        </button>
      </div>
    );
  }
  if (!uniforms) return <p role="status">Cargando…</p>;
  return (
    <div className="panel-vacio">
      <Shirt className="h-10 w-10 text-petrol-900" aria-hidden="true" />
      {uniforms.enabled ? (
        <p className="mt-4 whitespace-pre-line leading-8 [overflow-wrap:anywhere]">{uniforms.text}</p>
      ) : (
        <>
          <p className="mt-4 text-lg font-bold text-petrol-900">{UNIFORMS_SOON}</p>
          <p className="mt-2 text-slate-700">Por ahora no tenés que hacer nada.</p>
        </>
      )}
    </div>
  );
}
