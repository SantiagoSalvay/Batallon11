import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../services/api.js';
import PostsList from '../components/PostsList.jsx';
import { PageBand } from '../components/SectionHeader.jsx';
import Seo from '../components/Seo.jsx';
import { localStageBySlug } from '../lib/stages.js';
import { SITE_URL } from '../lib/seo.js';
import { pageSeo } from '../lib/seoPages.js';

export default function StagePublicationsPage() {
  const { slug } = useParams();
  const stage = localStageBySlug(slug);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    api
      .get(`/stages/${slug}/posts`)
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
  }, [slug]);

  if (!stage) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-papel px-4 pt-24 text-slate-700">
        <div className="text-center">
          <p>Etapa no encontrada</p>
          <Link to="/" className="public-button-primary mt-4">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  const seo = <Seo {...pageSeo(`/etapas/${slug}/publicaciones`, SITE_URL)} />;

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
      <PageBand back={`/etapas/${slug}`} backLabel={`Volver a ${stage.name}`} title={`Publicaciones de ${stage.name}`} />
      {error ? (
        <div className="container-app py-8"><p role="alert" className="panel-aviso panel-aviso-error">No se pudieron cargar las publicaciones. Revisá la conexión a internet y volvé a entrar en un rato.</p></div>
      ) : (
        <PostsList
          hideHeader
          posts={posts}
          emptyText="Todavía no hay publicaciones de esta etapa"
        />
      )}
    </div>
  );
}
