import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../../services/api.js';
import { ListState, Notice } from './AdminUi.jsx';
import { errorMessage } from './useAdminSection.js';

const formatMoment = (d) => new Date(d).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' });
const sheets = (n) => (n === 1 ? 'Queda 1 hoja pendiente' : `Quedan ${n} hojas pendientes`);

/** Estado de la planilla de Google, sólo para el ADMIN. */
export default function SheetCard() {
  const [sheet, setSheet] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const working = useRef(false);

  const sync = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const { data } = await api.post('/sheet/sync', {}, { timeout: 30000 });
      setSheet(data);
      setNotice(
        data.pending
          ? { type: 'error', text: `No se terminó de actualizar. ${sheets(data.pending)}: probá de nuevo en un rato.` }
          : { type: 'ok', text: 'La planilla quedó al día.' }
      );
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err, 'No se pudo actualizar la planilla.') });
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await api.get('/sheet');
      setSheet(data);
      // Recién conectada, o con algo que Google no aceptó antes: se completa sin tocar nada.
      if (data.connected && data.pending) sync();
    } catch {
      setFailed(true);
    }
  }, [sync]);

  useEffect(() => {
    load();
  }, [load]);

  const lastFailed = sheet?.lastErrorAt && (!sheet.lastSyncAt || sheet.lastErrorAt > sheet.lastSyncAt);

  return (
    <section>
      <h2 className="mb-3 font-serif text-xl font-bold text-petrol-900">Planilla de Google</h2>
      <ListState items={sheet} failed={failed} load={load}>
        {sheet && !sheet.connected && (
          <div className="panel-vacio !p-5">
            <p className="font-bold text-petrol-900">Planilla sin conectar</p>
            <p className="mt-1 text-slate-700">El sitio funciona igual. Para conectarla, pedíselo a quien se ocupa de la parte técnica del sitio.</p>
          </div>
        )}
        {sheet?.connected && (
          <div className="public-card rounded-lg p-[min(1rem,5vw)] sm:p-5">
            {notice && <Notice type={notice.type}>{notice.text}</Notice>}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p role="status" className="min-w-0 text-slate-700">
                <strong className="block text-petrol-900">
                  {sheet.lastSyncAt ? `Última actualización: ${formatMoment(sheet.lastSyncAt)}` : 'Todavía no se actualizó'}
                </strong>
                {busy && 'Actualizando. Puede tardar unos 20 segundos.'}
                {!busy && (sheet.pending ? `${sheets(sheet.pending)}.` : 'No hay nada pendiente.')}
                {!busy && lastFailed && ` El último intento falló: ${formatMoment(sheet.lastErrorAt)}.`}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                {sheet.url && (
                  <a href={sheet.url} target="_blank" rel="noopener noreferrer" className="panel-accion !min-h-12 !flex-none">
                    <ExternalLink className="h-5 w-5" aria-hidden="true" />
                    Abrir la planilla
                    <span className="sr-only"> (pestaña nueva)</span>
                  </a>
                )}
                <button type="button" onClick={sync} aria-disabled={busy} className="panel-guardar">
                  <RefreshCw className={`h-5 w-5 ${busy ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
                  {busy ? 'Actualizando…' : 'Actualizar planilla'}
                </button>
              </div>
            </div>
          </div>
        )}
      </ListState>
    </section>
  );
}
