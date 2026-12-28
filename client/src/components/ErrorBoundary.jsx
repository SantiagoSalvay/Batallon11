import { Component } from 'react';

/**
 * Evita que un fallo de render deje la pantalla completamente vacía.
 * Sin este límite, cualquier excepción desmonta todo el árbol y solo queda
 * visible el fondo del layout.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.error('[ErrorBoundary]', error, info?.componentStack);
    }
  }

  handleReload = () => {
    this.setState({ error: null });
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-papel px-6 py-16 text-center text-petrol-950">
        <span className="text-sm font-semibold text-petrol-900">
          Batallón 11
        </span>
        <h1 className="max-w-xl font-serif text-2xl font-bold sm:text-3xl">
          No pudimos mostrar esta sección
        </h1>
        <p className="max-w-md text-sm leading-6 text-slate-700">
          Ocurrió un problema al cargar el contenido. Tocá “Probar de nuevo” para
          cargar la página de nuevo.
        </p>
        {import.meta.env.DEV && (
          <pre className="max-w-xl overflow-x-auto rounded-md border border-slate-300 bg-white px-4 py-3 text-left text-xs text-red-700">
            {String(error?.message || error)}
          </pre>
        )}
        <button
          type="button"
          onClick={this.handleReload}
          className="public-button-primary"
        >
          Probar de nuevo
        </button>
      </div>
    );
  }
}
