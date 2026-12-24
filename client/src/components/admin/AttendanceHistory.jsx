import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../../services/api.js';
import { todayInCordoba } from '../../lib/register.js';
import { ListState } from './AdminUi.jsx';
import { historyCell, percent, shiftMonth } from './attendance.js';

const monthName = (month) =>
  new Date(`${month}-01`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function Total({ value }) {
  return (
    <td className="whitespace-nowrap px-3 py-2 text-center">
      <strong>{percent(value)}</strong>
      {value.total > 0 ? (
        <span className="block text-xs text-slate-600">{value.present} de {value.total}</span>
      ) : (
        <span className="sr-only">sin registros</span>
      )}
    </td>
  );
}

function HistoryTable({ data }) {
  const name = monthName(data.month);
  return (
    <div className="public-card relative overflow-x-auto rounded-lg" role="region" aria-label={`Asistencia de ${name}`} tabIndex={0}>
      <table className="w-full border-separate border-spacing-0 text-left text-sm text-slate-700">
        <caption className="sr-only">Asistencia de {name}: cada chico por sábado, con el porcentaje del mes y del año</caption>
        <thead className="text-slate-600">
          <tr>
            <th scope="col" className="panel-columna-fija px-3 py-3">Nombre</th>
            {data.saturdays.map((d) => (
              <th key={d} scope="col" className="whitespace-nowrap px-3 py-3 text-center">
                {Number(d.slice(8))}/{Number(d.slice(5, 7))}
                {!data.taken.includes(d) && <span className="block text-xs font-normal">Sin lista</span>}
              </th>
            ))}
            <th scope="col" className="px-3 py-3 text-center">Mes</th>
            <th scope="col" className="px-3 py-3 text-center">Año</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((item) => (
            <tr key={item.id} className="[&>*]:border-t [&>*]:border-slate-200">
              <th scope="row" className="panel-columna-fija px-3 py-2 font-bold text-petrol-900 [overflow-wrap:anywhere]">
                {item.firstName} {item.lastName}
              </th>
              {data.saturdays.map((d) => {
                const cell = historyCell(item, d, data.taken);
                return (
                  <td key={d} className="px-3 py-2 text-center">
                    <span aria-hidden="true" className="panel-marca" data-marca={cell.short}>{cell.short}</span>
                    <span className="sr-only">{cell.text}</span>
                  </td>
                );
              })}
              <Total value={item.month} />
              <Total value={item.year} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Historial de un mes. Montar con `key={stageSlug}`. */
export default function AttendanceHistory({ stageSlug }) {
  const thisMonth = todayInCordoba().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let stale = false;
    setFailed(false);
    setData(null);
    api
      .get('/attendance/history', { params: { stageSlug, month } })
      .then((res) => !stale && setData(res.data))
      .catch(() => !stale && setFailed(true));
    return () => {
      stale = true;
    };
  }, [stageSlug, month, retry]);

  const load = useCallback(() => setRetry((n) => n + 1), []);
  const isLast = month >= thisMonth;

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2 sm:justify-start">
        <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mes anterior" className="panel-accion !min-h-12 !flex-none">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p role="status" className="min-w-40 text-center font-serif text-xl font-bold text-petrol-900">{monthName(month)}</p>
        <button
          type="button"
          onClick={() => !isLast && setMonth(shiftMonth(month, 1))}
          aria-disabled={isLast}
          aria-label="Mes siguiente"
          className="panel-accion !min-h-12 !flex-none aria-disabled:opacity-50"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <ListState
        items={data?.items}
        failed={failed}
        load={load}
        emptyTitle="No hay nadie en esta etapa"
        emptyText="Cuando una familia anote a un chico de esta edad, va a aparecer acá."
      >
        {data && (
          <>
            <p className="mb-3 text-sm leading-6 text-slate-700">
              {data.saturdays.length === 0 && 'Todavía no hubo sábados este mes. '}
              P: presente. A: ausente. Un punto: no se tomó lista ese día. —: todavía no tiene registro. Los porcentajes
              cuentan solo los sábados en que se tomó lista y el chico ya estaba anotado.
            </p>
            <HistoryTable data={data} />
          </>
        )}
      </ListState>
    </>
  );
}
