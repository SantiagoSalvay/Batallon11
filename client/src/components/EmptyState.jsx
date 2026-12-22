import { SOCIAL_LINKS } from '../lib/social.js';

/** Aviso de sección sin contenido todavía: dice qué va a aparecer y dónde mirar mientras. */
export default function EmptyState({ title, text }) {
  return (
    <div className="mt-8 flex flex-col gap-6 rounded-md public-tint p-6 sm:flex-row sm:items-center sm:gap-8 sm:p-8">
      <svg viewBox="0 0 96 72" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-16 w-20 shrink-0 text-petrol-900" aria-hidden="true">
        <path d="M4 70V26l10-12 10 12v44M72 70V26l10-12 10 12v44M4 34h20M72 34h20M24 70V58a24 24 0 0 1 48 0v12M24 36h48" />
      </svg>
      <div className="flex-1">
        <p className="font-serif text-xl font-bold text-petrol-900">{title}</p>
        <p className="mt-1 max-w-xl leading-7 text-slate-700">{text}</p>
      </div>
      <a href={SOCIAL_LINKS[0].href} target="_blank" rel="noopener noreferrer" className="public-button-outline shrink-0">
        Ver el Instagram
      </a>
    </div>
  );
}
