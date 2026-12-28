/** Primer enlace de la página: con el teclado, saltea el menú. Solo se ve cuando tiene el foco. */
export default function SkipLink() {
  // Sin cambiar la dirección: un #contenido en el historial cerraría el formulario abierto en Mi familia.
  const skip = (e) => {
    e.preventDefault();
    const main = document.getElementById('contenido');
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: 'start' });
  };

  return (
    <a
      href="#contenido"
      onClick={skip}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:flex focus:min-h-12 focus:items-center focus:rounded-md focus:bg-sol focus:px-4 focus:py-2 focus:font-bold focus:text-petrol-950"
    >
      Saltar al contenido
    </a>
  );
}
