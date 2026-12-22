import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import PostsList from '../components/PostsList.jsx';
import { PageBand } from '../components/SectionHeader.jsx';
import Seo from '../components/Seo.jsx';
import { breadcrumbLd } from '../lib/seo.js';

export default function PublicationsPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/posts', { params: { limit: 100 } })
      .then((r) => {
        if (!cancelled) setPosts(r.data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const seo = (
    <Seo
      title="Publicaciones y novedades"
      description="Todas las publicaciones y novedades del Batallón 11 General José María Paz: actividades, campamentos, celebraciones y vida de las etapas."
      path="/publicaciones"
      jsonLd={breadcrumbLd([
        { name: 'Inicio', path: '/' },
        { name: 'Publicaciones', path: '/publicaciones' },
      ])}
    />
  );

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-papel pt-24 text-slate-500">
        {seo}
        <p role="status">Cargando…</p>
      </div>
    );
  }

  return (
    <div className="bg-papel">
      {seo}
      <PageBand back="/" backLabel="Volver al inicio" title="Todas las publicaciones" />
      {error ? (
        <div className="container-app py-8 text-red-700">
          No se pudieron cargar las publicaciones. Probá de nuevo en un rato.
        </div>
      ) : (
        <PostsList
          hideHeader
          posts={posts}
          showStage
          emptyText="Todavía no hay publicaciones"
        />
      )}
    </div>
  );
}
