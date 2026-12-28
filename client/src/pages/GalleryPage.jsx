import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Gallery from '../components/Gallery.jsx';
import { PageBand } from '../components/SectionHeader.jsx';
import Seo from '../components/Seo.jsx';
import { LOCAL_STAGES } from '../lib/stages.js';
import { SITE_URL } from '../lib/seo.js';
import { pageSeo } from '../lib/seoPages.js';

export default function GalleryPage() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);

    Promise.allSettled(
      LOCAL_STAGES.map((stage) => api.get(`/stages/${stage.slug}/gallery`))
    )
      .then((results) => {
        if (cancelled) return;
        const all = results.flatMap((result) =>
          result.status === 'fulfilled' ? result.value.data : []
        );
        if (all.length === 0 && results.every((r) => r.status === 'rejected')) {
          setError(true);
        }
        setImages(all);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const seo = <Seo {...pageSeo('/galeria', SITE_URL)} />;

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-papel pt-24 text-slate-700">
        {seo}
        <p role="status">Cargando…</p>
      </div>
    );
  }

  return (
    <div className="bg-papel">
      {seo}
      <PageBand back="/" backLabel="Volver al inicio" title="Galería de nuestro batallón" />
      {error ? (
        <div className="container-app py-8"><p role="alert" className="panel-aviso panel-aviso-error">No se pudieron cargar las fotos. Revisá la conexión a internet y volvé a entrar en un rato.</p></div>
      ) : (
        <Gallery images={images} hideHeader />
      )}
    </div>
  );
}
