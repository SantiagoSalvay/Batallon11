import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { api } from '../../services/api.js';
import { responsibleText } from './ChildInfo.jsx';
import { formatDate, formatDni } from './memberFormat.js';
import { errorMessage } from './useAdminSection.js';

/** Los datos se piden al tocar el botón, existen sólo en la hoja impresa y se descartan al terminar. */
export default function PrintChildren({ stageSlug, title, onError }) {
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!items) return undefined;
    const clear = () => setItems(null);
    window.addEventListener('afterprint', clear);
    // Hay navegadores de celular que nunca avisan que terminaron.
    const timer = setTimeout(clear, 60000);
    window.print();
    return () => {
      window.removeEventListener('afterprint', clear);
      clearTimeout(timer);
    };
  }, [items]);

  const print = async () => {
    if (busy) return;
    setBusy(true);
    onError(null);
    try {
      const { data } = await api.post('/children/print', stageSlug ? { stageSlug } : {});
      setItems(data.items);
    } catch (err) {
      onError(errorMessage(err, 'No se pudo preparar la lista para imprimir.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={print} aria-disabled={busy} className="panel-accion !min-h-12 !flex-none">
        <Printer className="h-5 w-5" aria-hidden="true" />
        {busy ? 'Preparando…' : 'Imprimir lista'}
      </button>
      {items &&
        createPortal(
          <div className="hoja-impresion">
            <h1>Batallón 11: {title}</h1>
            <p>{formatDate(new Date())}. {items.length} en la lista. Contiene datos personales: no la dejes a la vista.</p>
            <table>
              <thead>
                <tr>
                  <th scope="col">Apellido y nombre</th>
                  <th scope="col">DNI</th>
                  <th scope="col">Edad</th>
                  <th scope="col">Adulto responsable</th>
                  <th scope="col">En una emergencia</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.lastName}, {c.firstName}</th>
                    <td>{formatDni(c.dni)}</td>
                    <td>{c.age}</td>
                    <td>
                      {/* Acá no viene isSelf: sin vínculo, es el propio titular. */}
                      {responsibleText({ ...c, isSelf: !c.responsible.relationship })}
                      <br />
                      {c.responsible.phone}
                    </td>
                    <td>
                      {c.emergency ? <>{c.emergency.name} ({c.emergency.relationship})<br />{c.emergency.phone}</> : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
          document.body
        )}
    </>
  );
}
