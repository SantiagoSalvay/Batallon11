import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router';
import { m as motion } from 'framer-motion';
import { api, asset } from '../services/api.js';
import PostsList from '../components/PostsList.jsx';
import Gallery from '../components/Gallery.jsx';
import SectionHeader from '../components/SectionHeader.jsx';
import StageInfoSection from '../components/StageInfoSection.jsx';
import StageContactSection from '../components/StageContactSection.jsx';
import BackLink from '../components/BackLink.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Seo from '../components/Seo.jsx';
import StageStepIndicator from '../components/StageStepIndicator.jsx';
import { logoForStage, glowColorForStage } from '../lib/stageAssets.js';
import { localStageBySlug } from '../lib/stages.js';
import { breadcrumbLd, absoluteUrl } from '../lib/seo.js';

function metaDescription(stage) {
  const base = [stage.name, stage.motto].filter(Boolean).join(' — ');
  const full = `${base}. ${stage.description || ''}`.trim();
  return full.length > 160 ? `${full.slice(0, 157).trimEnd()}…` : full;
}

export default function StagePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  // Las etapas son fijas: se muestran al instante y la API suma novedades y fotos.
  const local = localStageBySlug(slug);
  const [remote, setRemote] = useState(null);
  const stage = remote?.slug === slug ? remote : local;
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [slug]);

  useEffect(() => {
    if (!localStageBySlug(slug)) return undefined;
    let cancelled = false;
    setLoading(true);
    api
      .get(`/stages/${slug}`)
      .then((r) => {
        if (!cancelled) setRemote(r.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const goHome = (e) => {
    e.preventDefault();
    navigate('/', { state: { scrollTo: 'top' } });
  };

  if (!stage) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-papel px-4 pt-20 text-slate-700">
        <div className="text-center">
          <p>Etapa no encontrada</p>
          <Link to="/" className="public-button-primary mt-4">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  const color = local?.color || stage.color;
  const displayStage = { ...stage, color };
  const posts = stage.posts || [];
  const gallery = stage.gallery || [];
  const logo = logoForStage(displayStage);

  return (
    <>
      <Seo
        title={stage.name}
        description={metaDescription(stage)}
        path={`/etapas/${slug}`}
        image={logo ? absoluteUrl(logo) : undefined}
        type="article"
        jsonLd={breadcrumbLd([
          { name: 'Inicio', path: '/' },
          { name: stage.name, path: `/etapas/${slug}` },
        ])}
      />
      <section
        className="on-petrol relative isolate border-b-8 bg-petrol-900 pt-24 text-white sm:pt-28"
        style={{ borderColor: glowColorForStage(displayStage) }}
      >
        {stage.coverImage && (
          <>
            <img
              src={asset(stage.coverImage)}
              alt=""
              className="absolute inset-0 -z-10 h-full w-full object-cover"
            />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-petrol-900/80" />
          </>
        )}
        <div className="container-app pb-10 sm:pb-16">
          <BackLink to="/" onClick={goHome} onDark>
            Volver al inicio
          </BackLink>

          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 flex items-center gap-4 sm:mt-10 sm:gap-10"
          >
            {logo && (
              <img
                src={logo}
                alt={stage.name}
                width="192"
                height="192"
                className="h-28 w-28 shrink-0 rounded-md bg-[#fff] object-contain p-2 sm:h-56 sm:w-56 sm:p-4"
              />
            )}
            <div className="min-w-0 flex-1">
              <StageStepIndicator slug={slug} />
              <h1 className="mt-1 break-words font-serif text-3xl font-extrabold leading-tight sm:text-6xl">
                {stage.name}
              </h1>
              {stage.motto && (
                <p className="mt-2 text-base text-white/85 sm:text-xl">
                  {stage.motto}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      <StageInfoSection stage={displayStage} />

      {posts.length > 0 && (
        <PostsList
          title={`Publicaciones de ${displayStage.name}`}
          posts={posts}
          emptyText="Todavía no hay publicaciones de esta etapa"
          compact
          maxItems={4}
          viewAllLink={`/etapas/${slug}/publicaciones`}
          viewAllThreshold={4}
          viewAllLabel="Ver más publicaciones"
          animate={false}
        />
      )}

      {gallery.length > 0 && (
        <Gallery
          title={`Galería de ${displayStage.name}`}
          images={gallery}
          carousel
          viewAllLink={`/etapas/${slug}/galeria`}
          viewAllThreshold={4}
          viewAllLabel="Ver más fotos"
          animate={false}
        />
      )}

      {!loading && posts.length === 0 && gallery.length === 0 && (
        <section className="public-section pt-16 sm:pt-24">
          <div className="container-app">
            <SectionHeader eyebrow="Novedades" title="Publicaciones y fotos" />
            <EmptyState
              title="Esta etapa todavía no publicó novedades"
              text="Cuando haya publicaciones o fotos nuevas, las vas a encontrar acá."
            />
          </div>
        </section>
      )}

      <StageContactSection stage={displayStage} />
    </>
  );
}
