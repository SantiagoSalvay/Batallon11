import { useEffect, useRef, useState } from 'react';
import { Download, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEscape } from '../lib/useEscape.js';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';

const toolbarButtonClass =
  'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md text-xs font-semibold text-white transition-colors hover:bg-white/15 focus-visible:!outline-sol focus-visible:!outline-offset-[-3px]';

function imageFileName(src) {
  try {
    const url = new URL(src, window.location.href);
    return url.pathname.split('/').filter(Boolean).pop() || 'imagen-batallon-11';
  } catch {
    return 'imagen-batallon-11';
  }
}

function fileExtension(fileName) {
  const cleanName = fileName.split('?')[0].split('#')[0];
  const dotIndex = cleanName.lastIndexOf('.');
  return dotIndex >= 0 ? cleanName.slice(dotIndex) : '';
}

function slugifyFileName(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function imageDownloadName(src, caption) {
  const originalName = imageFileName(src);
  const extension = fileExtension(originalName);
  const captionName = caption ? slugifyFileName(caption) : '';
  return captionName ? `${captionName}${extension}` : originalName;
}

export default function ZoomableImage({
  src,
  alt = '',
  imageKey,
  className = '',
  onClose,
  caption,
}) {
  useEscape(onClose);
  const closeRef = useRef(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const downloadName = imageDownloadName(src, caption);

  // No con autoFocus: al pasar de foto el visor se rehace y le sacaría el foco a "Siguiente".
  useEffect(() => closeRef.current?.focus(), []);

  const handleDownload = async (event) => {
    event.stopPropagation();
    if (isDownloading) return;

    setIsDownloading(true);
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error('No se pudo descargar la imagen');

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch {
      const separator = src.includes('?') ? '&' : '?';
      window.location.href = `${src}${separator}download=${encodeURIComponent(downloadName)}`;
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className={`flex flex-col ${className}`} onClick={(event) => event.stopPropagation()}>
      <TransformWrapper
        key={imageKey || src}
        initialScale={1}
        minScale={1}
        maxScale={4}
        centerOnInit
        centerZoomedOut
        limitToBounds
        wheel={{ step: 0.015 }}
        pinch={{ step: 5 }}
        doubleClick={{ mode: 'toggle', step: 1.4 }}
        panning={{ velocityDisabled: true }}
      >
        {({ zoomIn, zoomOut }) => (
          <>
            <div className="mb-2 grid w-full max-w-lg shrink-0 grid-cols-4 gap-1 self-center rounded-md bg-petrol-950 p-1">
              <button ref={closeRef} type="button" onClick={onClose} className={toolbarButtonClass}>
                <X className="h-6 w-6" aria-hidden="true" />
                Cerrar
              </button>
              <button type="button" onClick={() => zoomIn(0.6)} className={toolbarButtonClass}>
                <ZoomIn className="h-6 w-6" aria-hidden="true" />
                Agrandar
              </button>
              <button type="button" onClick={() => zoomOut(0.6)} className={toolbarButtonClass}>
                <ZoomOut className="h-6 w-6" aria-hidden="true" />
                Achicar
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={isDownloading}
                className={`${toolbarButtonClass} disabled:cursor-wait disabled:opacity-60`}
              >
                <Download className="h-6 w-6" aria-hidden="true" />
                Guardar
              </button>
            </div>

            <div className="min-h-0 flex-1">
              <TransformComponent
                wrapperStyle={{ width: '100%', height: '100%' }}
                contentStyle={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <img src={src} alt={alt} draggable={false} className="max-h-full max-w-full select-none object-contain" />
              </TransformComponent>
            </div>

            {caption && <p className="shrink-0 px-2 pt-2 text-center font-semibold text-white">{caption}</p>}
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
