/**
 * Lo primero de la página: con el teclado, saltea el menú. Solo se ve cuando tiene el foco.
 * Es un botón: un enlace a la misma página cerraría el formulario abierto en Mi familia.
 */
export default function SkipLink() {
  const skip = () => {
    const main = document.getElementById('contenido');
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: 'start' });
  };

  return (
    <button
      type="button"
      onClick={skip}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:flex focus:min-h-12 focus:items-center focus:rounded-md focus:bg-sol focus:px-4 focus:py-2 focus:font-bold focus:text-petrol-950"
    >
      Saltar al contenido
    </button>
  );
}
