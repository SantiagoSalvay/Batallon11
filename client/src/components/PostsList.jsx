import { lazy, Suspense, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { asset } from '../services/api.js';
import { safeText } from '../lib/safeText.js';
import { localStageBySlug } from '../lib/stages.js';
import { useBackToClose } from '../lib/useBackToClose.js';
import { useTrapFocus } from '../lib/useTrapFocus.js';
import { useEscape } from '../lib/useEscape.js';
import EmptyState from './EmptyState.jsx';
import SectionHeader from './SectionHeader.jsx';

// El visor con zoom se baja recién al abrir una publicación.
const ZoomableImage = lazy(() => import('./ZoomableImage.jsx'));

function formatDate(d) {
  try {
    return new Date(d).toLocaleDateString('es-AR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function formatDateShort(d) {
  try {
    return new Date(d).toLocaleDateString('es-AR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function postImages(post) {
  if (Array.isArray(post.images) && post.images.length > 0) return post.images;
  return post.imageUrl ? [{ id: `${post.id}-cover`, imageUrl: post.imageUrl }] : [];
}

/** De qué etapa es, para las listas que mezclan todo el batallón. */
function StageName({ post }) {
  const stage = localStageBySlug(post.stageSlug);
  return stage ? <span className="block text-petrol-900">{stage.name}</span> : null;
}

/** Texto completo de la publicación abierta, debajo de la foto si la tiene. */
function PostText({ post, showStage, hasPhoto, onClose }) {
  useEscape(onClose);

  return (
    <article className="mx-auto mt-4 max-w-2xl rounded-md bg-white p-6 text-petrol-950 sm:p-10">
      {/* Con foto, el "Cerrar" de arriba es el del visor. */}
      {!hasPhoto && (
        <button type="button" autoFocus onClick={onClose} className="public-button-outline mb-4">
          <X className="h-5 w-5" aria-hidden="true" />
          Cerrar
        </button>
      )}
      <p className="text-sm font-semibold text-petrol-900">
        {formatDate(post.createdAt)}
        {showStage && <StageName post={post} />}
      </p>
      <h3 className="mt-2 font-serif text-2xl font-bold leading-tight">{safeText(post.title)}</h3>
      <p className="mt-4 whitespace-pre-line leading-7">{safeText(post.content)}</p>
      <button type="button" onClick={onClose} className="public-button-primary mt-8">
        Cerrar
      </button>
    </article>
  );
}

export default function PostsList({
  title,
  posts = [],
  emptyText = 'Todavía no hay publicaciones',
  showViewAll = false,
  compact = false,
  maxItems,
  viewAllLink,
  viewAllLabel = 'Ver más publicaciones',
  viewAllThreshold = 4,
  animate = true,
  showStage = false,
  hideHeader = false,
}) {
  const [activePost, setActivePost] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const visiblePosts = maxItems != null ? posts.slice(0, maxItems) : posts;
  const showMoreLink = viewAllLink && posts.length > viewAllThreshold;
  const activeImages = activePost ? postImages(activePost) : [];
  const activeImage = activeImages[activeImageIndex] || activeImages[0];

  const openPost = (post) => {
    setActivePost(post);
    setActiveImageIndex(0);
  };

  const closePost = () => {
    setActivePost(null);
    setActiveImageIndex(0);
  };
  const viewer = useRef(null);
  useBackToClose(Boolean(activePost), closePost);
  useTrapFocus(viewer, Boolean(activePost));

  const moveImage = (direction) => {
    setActiveImageIndex((current) => {
      if (activeImages.length === 0) return 0;
      return (current + direction + activeImages.length) % activeImages.length;
    });
  };

  // Sin encabezado propio, las tarjetas cuelgan directo del h1 de la página.
  const CardTitle = hideHeader ? 'h2' : 'h3';
  // En la portada la primera publicación va destacada (2 de 3 columnas, 2 filas).
  const hasFeature =
    compact && animate && visiblePosts.length >= 3 && postImages(visiblePosts[0]).length > 0;
  // Cuántas quedan sueltas en la última fila, para estirarlas y no dejar huecos.
  const loose = hasFeature ? (visiblePosts.length - 3) % 3 : 0;
  const gridClass = compact
    ? `mt-6 grid gap-4 sm:mt-8 sm:grid-cols-2 lg:gap-5 ${
        hasFeature ? 'lg:grid-cols-6' : visiblePosts.length === 4 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
      }`
    : 'mt-8 grid gap-5 lg:grid-cols-3';

  return (
    <section id="publicaciones" className={`public-section ${hideHeader ? 'pb-16 pt-4 sm:pb-24 sm:pt-8' : 'py-16 sm:py-24'}`}>
      <div className="container-app">
        {!hideHeader && (
          <SectionHeader
            eyebrow="Novedades"
            title={title || 'Últimas novedades'}
            action={
              (showViewAll && posts.length >= 3) || showMoreLink ? (
                <Link
                  to={viewAllLink || '/publicaciones'}
                  className={`public-button-outline ${
                    compact && showMoreLink ? 'hidden lg:inline-flex' : ''
                  }`}
                >
                  {showMoreLink ? viewAllLabel : 'Ver todas'}
                </Link>
              ) : null
            }
          />
        )}

        {visiblePosts.length === 0 ? (
          <EmptyState
            title={emptyText}
            text="Las novedades, avisos y crónicas de actividades se publican en esta página."
          />
        ) : (
          <div className={gridClass}>
            {visiblePosts.map((p, idx) => {
              const Card = animate ? motion.article : 'article';
              const motionProps = animate
                ? {
                    initial: { opacity: 0, y: 18 },
                    whileInView: { opacity: 1, y: 0 },
                    viewport: { once: true, amount: 0.15 },
                    transition: { delay: idx * 0.04 },
                  }
                : {};
              const images = postImages(p);
              const previewImageUrl = images[0]?.imageUrl;
              const feature = hasFeature && idx === 0;
              const wide = loose === 1 && idx === visiblePosts.length - 1;
              let span = '';
              if (hasFeature) {
                if (feature) span = 'lg:col-span-4 lg:row-span-2';
                else if (wide) span = 'lg:col-span-6';
                else if (loose === 2 && idx >= visiblePosts.length - 2) span = 'lg:col-span-3';
                else span = 'lg:col-span-2';
              }

              return (
                <Card
                  key={p.id}
                  {...motionProps}
                  className={`public-card overflow-hidden rounded-md ${span} ${
                    // En el celular, una por fila: alcanza con las tres primeras y el botón para ver el resto.
                    compact && showMoreLink && idx > 2 ? 'max-sm:hidden' : ''
                  } ${
                    compact ? `flex flex-col ${feature ? '' : 'lg:block'}` : ''
                  }`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openPost(p)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      openPost(p);
                    }}
                    className={`block h-full w-full cursor-pointer text-left ${feature ? 'lg:flex lg:flex-col' : ''}`}
                  >
                    {previewImageUrl ? (
                      <div
                        className={`relative ${
                          compact
                            ? `aspect-[16/9] overflow-hidden bg-petrol-950 ${
                                feature
                                  ? 'lg:aspect-auto lg:min-h-[22rem] lg:flex-1'
                                  : wide
                                    ? 'lg:aspect-[3/1]'
                                    : ''
                              }`
                            : 'aspect-[16/9] overflow-hidden bg-petrol-950'
                        }`}
                      >
                        <img
                          src={asset(previewImageUrl)}
                          alt={safeText(p.title)}
                          className={`h-full w-full object-cover object-center transition hover:scale-105 ${
                            feature ? 'lg:absolute lg:inset-0' : ''
                          }`}
                          loading="lazy"
                        />
                        {images.length > 1 && (
                          <span className="absolute right-3 top-3 rounded-md bg-petrol-950/90 px-2.5 py-1 text-xs font-bold text-white">
                            {images.length} fotos
                          </span>
                        )}
                      </div>
                    ) : null}
                    <div className={compact ? `flex flex-col p-[min(1rem,5vw)] lg:p-5 ${feature ? 'lg:p-8' : 'flex-1'}` : 'p-[min(1.25rem,6.25vw)]'}>
                      {compact ? (
                        <>
                          <div className="text-sm font-semibold text-petrol-900 lg:hidden">
                            {formatDateShort(p.createdAt)}
                            {showStage && <StageName post={p} />}
                          </div>
                          <div className="hidden text-sm font-semibold text-petrol-900 lg:block">
                            {formatDate(p.createdAt)}
                            {showStage && <StageName post={p} />}
                          </div>
                          <CardTitle
                            className={`mt-1 font-serif text-xl font-bold leading-snug text-petrol-950 lg:mt-2 lg:leading-tight ${
                              feature ? 'lg:text-3xl' : 'lg:text-xl'
                            }`}
                          >
                            {safeText(p.title)}
                          </CardTitle>
                          <p
                            className={`mt-2 line-clamp-3 text-sm leading-6 text-slate-700 lg:mt-3 lg:whitespace-pre-line ${
                              feature ? 'lg:line-clamp-3 lg:max-w-2xl lg:text-base lg:leading-7' : 'lg:line-clamp-4 lg:text-sm lg:leading-6'
                            }`}
                          >
                            {safeText(p.content)}
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="text-sm font-semibold text-petrol-900">
                            {formatDate(p.createdAt)}
                            {showStage && <StageName post={p} />}
                          </div>
                          <CardTitle className="mt-2 font-serif text-xl font-bold leading-tight text-petrol-950">
                            {safeText(p.title)}
                          </CardTitle>
                          <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-6 text-slate-700">
                            {safeText(p.content)}
                          </p>
                        </>
                      )}
                      <span className="mt-3 block text-sm font-bold text-petrol-900 underline underline-offset-4">Leer completa</span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {showMoreLink && compact && (
          <div className="mt-6 flex justify-center lg:hidden">
            <Link
              to={viewAllLink}
              className="public-button-primary"
            >
              {viewAllLabel}
            </Link>
          </div>
        )}
      </div>

      <AnimatePresence>
        {activePost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            ref={viewer}
            role="dialog"
            aria-modal="true"
            aria-label={safeText(activePost.title)}
            className="fixed inset-0 z-50 overflow-y-auto bg-black/90 px-4 py-6 text-white sm:px-6"
            onClick={closePost}
          >
            <div className="mx-auto flex min-h-full max-w-5xl items-center justify-center">
              <motion.div
                initial={{ scale: 0.98 }}
                animate={{ scale: 1 }}
                className="w-full"
                onClick={(e) => e.stopPropagation()}
              >
                {activeImage && (
                  <div>
                    <Suspense fallback={null}>
                      <ZoomableImage
                        src={asset(activeImage.imageUrl)}
                        alt={safeText(activePost.title)}
                        imageKey={activeImage.id || activeImage.imageUrl}
                        className="h-[50vh] w-full sm:h-[65vh]"
                        onClose={closePost}
                      />
                    </Suspense>
                    {activeImages.length > 1 && (
                      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4">
                        <button type="button" onClick={() => moveImage(-1)} className="public-button-secondary gap-1 !px-3">
                          <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                          Anterior
                        </button>
                        <p role="status" className="text-center text-sm font-semibold">
                          <span className="max-sm:sr-only">Foto </span>
                          {activeImageIndex + 1} de {activeImages.length}
                        </p>
                        <button type="button" onClick={() => moveImage(1)} className="public-button-secondary gap-1 !px-3">
                          Siguiente
                          <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <PostText post={activePost} showStage={showStage} hasPhoto={Boolean(activeImage)} onClose={closePost} />
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}