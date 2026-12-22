/** Encabezado común: título, una línea de contexto y la acción principal de la pantalla. */
export default function AdminPageHeader({ title, description, actions }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
      <div className="min-w-0">
        <h1 className="public-title">{title}</h1>
        {description && <p className="mt-2 max-w-xl leading-7 text-slate-700">{description}</p>}
      </div>
      {actions}
    </header>
  );
}
