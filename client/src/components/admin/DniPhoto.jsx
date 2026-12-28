import { useCallback, useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { api } from '../../services/api.js';
import { useBackToClose } from '../../lib/useBackToClose.js';

const MAX_ZOOM = 4;

function Viewer({ src, alt, onClose }) {
  const ref = useRef(null);
  const [zoom, setZoom] = useState(1);
  useBackToClose(true, () => ref.current.close());
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={alt} className="panel-visor">
      <div className="flex justify-between gap-2 p-2">
        <div className="flex items-center gap-2">
          <button type="button" className="panel-visor-boton !h-14 !w-auto px-2 text-xs font-semibold" aria-disabled={zoom === 1} onClick={() => setZoom((z) => Math.max(1, z - 1))}>
            <ZoomOut className="h-6 w-6" aria-hidden="true" />
            Achicar
          </button>
          <button type="button" className="panel-visor-boton !h-14 !w-auto px-2 text-xs font-semibold" aria-disabled={zoom === MAX_ZOOM} onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}>
            <ZoomIn className="h-6 w-6" aria-hidden="true" />
            Agrandar
          </button>
          <span role="status" className="font-bold">{zoom * 100} %</span>
        </div>
        <button type="button" className="panel-visor-boton !h-14 !w-auto px-3 text-xs font-semibold" onClick={() => ref.current.close()}>
          <X className="h-6 w-6" aria-hidden="true" />
          Cerrar
        </button>
      </div>
      {/* Con foco, las flechas recorren la foto ampliada. */}
      <div tabIndex={0} role="group" aria-label="Foto ampliada" className="min-h-0 flex-1 overflow-auto">
        <img src={src} alt={alt} draggable={false} style={{ width: `${zoom * 100}%` }} className="mx-auto max-w-none" />
      </div>
    </dialog>
  );
}

/**
 * Foto del DNI. Se baja con la sesión y vive sólo en memoria: no hay una dirección para copiar, y se libera
 * al cerrar. Montar con `key` por versión. `onReady` avisa cuando se ve.
 */
export default function DniPhoto({ userId, name, onReady }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const alt = `Foto del DNI de ${name}`;

  useEffect(() => {
    const controller = new AbortController();
    let url = null;
    setFailed(false);
    api
      .get(`/verifications/${encodeURIComponent(userId)}/photo`, { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(data);
        setSrc(url);
      })
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [userId, attempt]);

  if (failed) {
    return (
      <div role="alert" className="panel-vacio !p-4">
        <p className="font-bold text-petrol-900">No se pudo cargar la foto</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="panel-accion mt-3 !min-h-12">Probar de nuevo</button>
      </div>
    );
  }
  if (!src) {
    return <p role="status" className="public-tint grid h-56 place-items-center rounded-md text-slate-700">Cargando la foto…</p>;
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block w-full rounded-md" aria-label={`Ampliar: ${alt}`}>
        <img
          src={src}
          alt=""
          draggable={false}
          onLoad={() => onReady(true)}
          onError={() => setFailed(true)}
          className="public-tint max-h-96 w-full rounded-md object-contain"
        />
        <span className="mt-1 inline-flex min-h-12 items-center gap-2 font-bold text-petrol-600">
          <ZoomIn className="h-5 w-5" aria-hidden="true" />
          Tocá la foto para ampliarla
        </span>
      </button>
      {open && <Viewer src={src} alt={alt} onClose={close} />}
    </>
  );
}
