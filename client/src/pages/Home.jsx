import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { api } from '../services/api.js';
import Hero from '../components/Hero.jsx';
import AboutSection from '../components/AboutSection.jsx';
import StagesGrid from '../components/StagesGrid.jsx';
import Gallery from '../components/Gallery.jsx';
import VisitUsSection from '../components/VisitUsSection.jsx';
import EventsSection from '../components/EventsSection.jsx';
import PostsList from '../components/PostsList.jsx';
import ContactSection from '../components/ContactSection.jsx';
import Seo from '../components/Seo.jsx';
import { LOCAL_STAGES } from '../lib/stages.js';
import { SITE_URL } from '../lib/seo.js';
import { eventsLd, pageSeo } from '../lib/seoPages.js';

export default function Home() {
  const location = useLocation();
  const [events, setEvents] = useState(null);
  const [eventsFailed, setEventsFailed] = useState(false);
  const [posts, setPosts] = useState([]);
  const [stageGalleryImages, setStageGalleryImages] = useState([]);

  useEffect(() => {
    const target = location.state?.scrollTo;
    if (!target) return;
    const t = setTimeout(() => {
      if (target === 'top') {
        window.scrollTo({ top: 0 });
      } else {
        const el = document.getElementById(target);
        if (el) el.scrollIntoView({ block: 'start' });
      }
      window.history.replaceState({}, '');
    }, 150);
    return () => clearTimeout(t);
  }, [location]);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      api.get('/events'),
      api.get('/stage-gallery/mixed', { params: { limit: 8 } }),
      api.get('/posts', { params: { limit: 7 } }),
    ]).then((results) => {
      if (cancelled) return;
      const [e, g, p] = results;
      if (e.status === 'fulfilled' && Array.isArray(e.value.data)) setEvents(e.value.data);
      else setEventsFailed(true);
      if (g.status === 'fulfilled' && Array.isArray(g.value.data)) setStageGalleryImages(g.value.data);
      if (p.status === 'fulfilled' && Array.isArray(p.value.data)) setPosts(p.value.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const seo = pageSeo('/', SITE_URL);

  return (
    <>
      <Seo {...seo} jsonLd={[...seo.jsonLd, ...eventsLd(events ?? [], SITE_URL)]} />
      <Hero />
      <AboutSection />
      <StagesGrid stages={LOCAL_STAGES} />
      {posts.length > 0 && (
        <PostsList
          posts={posts}
          showStage
          compact
          maxItems={6}
          viewAllLink="/publicaciones"
          viewAllThreshold={3}
        />
      )}
      <EventsSection events={events} failed={eventsFailed} />
      {stageGalleryImages.length > 0 && (
        <Gallery
          title="Galería de nuestro batallón"
          images={stageGalleryImages}
          maxItems={8}
          layout="carousel"
          viewAllLink="/galeria"
          viewAllLabel="Ver todas las fotos"
          viewAllThreshold={3}
        />
      )}
      <VisitUsSection />
      <ContactSection />
    </>
  );
}
