// Dos períodos iguales de 1200: al correrse la mitad del ancho, el dibujo empalma solo.
const ola = (y, alto) =>
  `M0 ${y} Q300 ${y - alto} 600 ${y} T1200 ${y} T1800 ${y} T2400 ${y} V96 H0 Z`;

const CAPAS = [
  { d: ola(44, 42), className: 'fill-rio' },
  { d: ola(58, -40), className: 'fill-monte' },
];

/** El río y las sierras del escudo. `className` da el color de la sección que sigue. */
export default function Rio({ className = 'fill-papel' }) {
  return (
    <div className="rio" aria-hidden="true">
      {[...CAPAS, { d: ola(78, 26), className }].map((capa) => (
        <svg key={capa.d} viewBox="0 0 2400 96" preserveAspectRatio="none">
          <path d={capa.d} className={capa.className} />
        </svg>
      ))}
    </div>
  );
}
