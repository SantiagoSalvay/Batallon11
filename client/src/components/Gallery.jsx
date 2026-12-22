import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { asset } from '../services/api.js';
import { safeText } from '../lib/safeText.js';
import EmptyState from './EmptyState.jsx';
import SectionHeader from './SectionHeader.jsx';

// El visor con zoom se baja recién al abrir una foto.
const ZoomableImage = lazy(() => import('./ZoomableImage.jsx'));

function photoLabel(img) {
  return safeText(img.caption) || 'Foto del batallón';
}

function GalleryGrid({ images, animate, onSelect }) {
  return (
    <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {images.map((img, idx) => {
        const Btn = animate ? motion.button : 'button';
        const motionProps = animate
          ? {
              initial: { opacity: 0, scale: 0.98 },
              whileInView: { opacity: 1, scale: 1 },
              viewport: { once: true, amount: 0.15 },
              transition: { delay: idx * 0.03 },
            }
          : {};

        return (
          <Btn
            key={img.id}
            type="button"
            {...motionProps}
            onClick={() => onSelect(img)}
            className="group relative aspect-square overflow-hidden rounded-md border border-slate-200 bg-slate-100"
          >
            <img
              src={asset(img.imageUrl)}
              alt={photoLabel(img)}
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-105"
            />
          </Btn>
        );
      })}
    </div>
  );
}

function GalleryCarouselArrow({ direction, onClick }) {
  const isPrev = direction === 'prev';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`absolute ${
        isPrev ? 'left-2 sm:left-4' : 'right-2 sm:right-4'
      } top-1/2 z-10 grid h-12 w-11 -translate-y-1/2 place-items-center rounded-md bg-petrol-950/70 text-white transition-colors hover:bg-petrol-950`}
      aria-label={isPrev ? 'Foto anterior' : 'Foto siguiente'}
    >
      {isPrev ? <ChevronLeft className="h-7 w-7" strokeWidth={2.2} /> : <ChevronRight className="h-7 w-7" strokeWidth={2.2} />}
    </button>
  );
}

function GalleryCarousel({ images, onSelect }) {
  const trackRef = useRef(null);
  const itemRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, moved: false });
  const suppressClickRef = useRef(false);
  const [position, setPosition] = useState(images.length);
  const [itemStep, setItemStep] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [animateTrack, setAnimateTrack] = useState(true);
  const shouldLoop = images.length > 1;
  const carouselImages = shouldLoop ? [...images, ...images, ...images] : images;

  useEffect(() => {
    setAnimateTrack(false);
    setPosition(shouldLoop ? images.length : 0);

    const frame = window.requestAnimationFrame(() => setAnimateTrack(true));
    return () => window.cancelAnimationFrame(frame);
  }, [images.length, shouldLoop]);

  useEffect(() => {
    const measure = () => {
      const track = trackRef.current;
      const item = itemRef.current;
      if (!track || !item) return;

      const styles = window.getComputedStyle(track);
      const gap = parseFloat(styles.columnGap || styles.gap) || 0;
      setItemStep(item.getBoundingClientRect().width + gap);
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [images.length]);

  const restoreTransition = () => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setAnimateTrack(true));
    });
  };

  const move = (step) => {
    if (!shouldLoop) return;
    setAnimateTrack(true);
    setPosition((current) => current + step);
  };

  const handleTransitionEnd = (event) => {
    if (event.target !== event.currentTarget || !shouldLoop) return;

    if (position >= images.length * 2) {
      setAnimateTrack(false);
      setPosition(position - images.length);
      restoreTransition();
    } else if (position < images.length) {
      setAnimateTrack(false);
      setPosition(position + images.length);
      restoreTransition();
    }
  };

  const handlePointerDown = (event) => {
    if (!shouldLoop || (event.pointerType === 'mouse' && event.button !== 0)) return;
    dragRef.current = { active: true, startX: event.clientX, moved: false };
    setAnimateTrack(false);
    trackRef.current?.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current.active) return;
    const delta = event.clientX - dragRef.current.startX;
    if (Math.abs(delta) > 6) dragRef.current.moved = true;
    setDragOffset(delta);
  };

  const endDrag = (event) => {
    if (!dragRef.current.active) return;
    const delta = event.clientX - dragRef.current.startX;
    const moved = dragRef.current.moved;
    dragRef.current.active = false;
    trackRef.current?.releasePointerCapture?.(event.pointerId);
    setDragOffset(0);
    setAnimateTrack(true);

    if (itemStep && Math.abs(delta) > itemStep * 0.18) {
      const steps = Math.max(1, Math.round(Math.abs(delta) / itemStep));
      move(delta < 0 ? steps : -steps);
    }

    if (moved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
  };

  const handleSelect = (img) => {
    if (suppressClickRef.current) return;
    onSelect(img);
  };

  return (
    <div className="relative mt-8 overflow-hidden">
      {shouldLoop && (
        <>
          <GalleryCarouselArrow direction="prev" onClick={() => move(-1)} />
          <GalleryCarouselArrow direction="next" onClick={() => move(1)} />
        </>
      )}

      <div
        ref={trackRef}
        onTransitionEnd={handleTransitionEnd}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`flex gap-1 sm:gap-2 ${shouldLoop ? '' : 'justify-center'} ${
          animateTrack ? 'transition-transform duration-500 ease-out' : ''
        } ${shouldLoop ? 'cursor-grab touch-pan-y select-none active:cursor-grabbing' : ''}`}
        style={{
          transform: itemStep
            ? `translate3d(${-position * itemStep + dragOffset}px, 0, 0)`
            : undefined,
          willChange: 'transform',
        }}
      >
        {carouselImages.map((img, idx) => (
          <button
            key={`${Math.floor(idx / images.length)}-${img.id}-${img.imageUrl}`}
            ref={idx === 0 ? itemRef : null}
            type="button"
            onClick={() => handleSelect(img)}
            draggable={false}
            {...(shouldLoop && Math.floor(idx / images.length) !== 1
              ? { tabIndex: -1, 'aria-hidden': true }
              : {})}
            className="group relative aspect-[4/3] w-[82%] shrink-0 overflow-hidden bg-slate-100 sm:w-[54%] lg:w-[35%] xl:w-[31%]"
          >
            <img
              src={asset(img.imageUrl)}
              alt={photoLabel(img)}
              loading="lazy"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Pocas fotos: reparten todo el ancho, sin girar, para que ninguna se vea repetida. */
function GalleryRow({ images, onSelect }) {
  return (
    <div className="mt-8 grid gap-2 sm:auto-cols-fr sm:grid-flow-col">
      {images.map((img) => (
        <button
          key={img.id}
          type="button"
          onClick={() => onSelect(img)}
          className="group relative aspect-[4/3] overflow-hidden bg-slate-100 sm:aspect-auto sm:h-[26rem]"
        >
          <img
            src={asset(img.imageUrl)}
            alt={photoLabel(img)}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105"
          />
        </button>
      ))}
    </div>
  );
}

export default function Gallery({
  title = 'Galería',
  images = [],
  carousel = false,
  layout = 'grid',
  maxItems,
  viewAllLink,
  viewAllLabel = 'Ver más fotos',
  viewAllThreshold = 4,
  animate = true,
  hideHeader = false,
}) {
  const [active, setActive] = useState(null);
  const visibleImages = maxItems != null ? images.slice(0, maxItems) : images;
  const showMoreLink = viewAllLink && images.length > viewAllThreshold;
  const showSlider = layout === 'carousel';

  return (
    <section id="galeria" className={`public-band ${hideHeader ? 'pb-16 pt-4 sm:pb-24 sm:pt-8' : 'py-16 sm:py-24'}`}>
      <div className="container-app">
        {!hideHeader && (
          <SectionHeader
            eyebrow="Galería"
            title={title}
            action={
              showMoreLink ? (
                <Link
                  to={viewAllLink}
                  className={`public-button-outline ${
                    carousel && !showSlider ? 'hidden lg:inline-flex' : 'inline-flex'
                  }`}
                >
                  {viewAllLabel}
                </Link>
              ) : null
            }
          />
        )}

        {visibleImages.length === 0 ? (
          <EmptyState
            title="Todavía no hay fotos publicadas"
            text="Las fotos de actividades y campamentos van a aparecer acá."
          />
        ) : showSlider ? null : carousel ? (
          <>
            <div className="stage-gallery-carousel mt-6 lg:hidden">
              <div className="flex gap-3 overflow-x-auto overscroll-x-contain pb-3 pt-1 snap-x snap-mandatory scroll-smooth [-webkit-overflow-scrolling:touch]">
                {visibleImages.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActive(img)}
                    className="group relative h-32 w-32 shrink-0 snap-start overflow-hidden rounded-md border border-slate-200 bg-slate-100"
                  >
                    <img
                      src={asset(img.imageUrl)}
                      alt={photoLabel(img)}
                      loading="lazy"
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>
              {showMoreLink && (
                <div className="mt-4 flex justify-center">
                  <Link
                    to={viewAllLink}
                    className="public-button-primary px-6 py-2.5 text-sm"
                  >
                    {viewAllLabel}
                  </Link>
                </div>
              )}
            </div>

            <div className="hidden lg:block">
              <GalleryGrid images={visibleImages} animate={animate} onSelect={setActive} />
            </div>
          </>
        ) : (
          <GalleryGrid images={visibleImages} animate={animate} onSelect={setActive} />
        )}
      </div>

      {/* En pantalla entran hasta 5 fotos a la vez: con menos, el carrusel mostraría copias. */}
      {showSlider && visibleImages.length >= 5 && (
        <GalleryCarousel images={visibleImages} onSelect={setActive} />
      )}
      {showSlider && visibleImages.length > 0 && visibleImages.length < 5 && (
        <GalleryRow images={visibleImages} onSelect={setActive} />
      )}

      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="Foto ampliada"
            className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-6"
            onClick={() => setActive(null)}
          >
            <motion.div
              key={active.id}
              initial={{ scale: 0.98 }}
              animate={{ scale: 1 }}
              className="relative h-[86vh] w-[94vw] max-w-6xl"
              onClick={(event) => event.stopPropagation()}
            >
              <Suspense fallback={null}>
                <ZoomableImage
                  src={asset(active.imageUrl)}
                  alt={safeText(active.caption) || ''}
                  imageKey={active.id}
                  className="h-full"
                  onClose={() => setActive(null)}
                  caption={safeText(active.caption)}
                />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
