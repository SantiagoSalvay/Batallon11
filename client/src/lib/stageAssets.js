// Logos de etapas en /public/img (fuente única; no se guardan en la base de datos).
// Son versiones livianas de los originales que están en /public.

export const STAGE_LOGOS = {
  soles: '/img/etapa-soles.webp',
  'horneros-pichones': '/img/etapa-horneros-pichones.webp',
  'caminantes-chispistas': '/img/etapa-caminantes-chispistas.webp',
  'pioneros-fuegos': '/img/etapa-pioneros-fuegos.webp',
  rastreadores: '/img/etapa-rastreadores.webp',
  baqueanos: '/img/etapa-baqueanos.webp',
};

// Color predominante real del logo (para el glow/luz que difumina alrededor).
export const STAGE_GLOW_COLORS = {
  soles: '#FBBF24',
  'horneros-pichones': '#16A34A',
  'caminantes-chispistas': '#65A30D',
  'pioneros-fuegos': '#F97316',
  rastreadores: '#DC2626',
  baqueanos: '#3a4c93',
};

export const BRAND_LOGO = '/img/escudo.webp';
export const EMBLEMA = '/img/emblema.webp';

export function logoForStage(stage) {
  if (!stage) return null;
  return STAGE_LOGOS[stage.slug] || null;
}

export function glowColorForStage(stage) {
  if (!stage) return '#3458ff';
  return STAGE_GLOW_COLORS[stage.slug] || stage.color || '#3458ff';
}
