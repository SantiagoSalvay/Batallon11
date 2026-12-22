import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, asset } from '../../services/api.js';
import AdminFileInput from './AdminFileInput.jsx';
import AdminPageHeader from './AdminPageHeader.jsx';
import { AdminForm, DeleteDialog, ListState, Notice } from './AdminUi.jsx';
import { useAdminSection } from './useAdminSection.js';

function PhotoForm({ url, stageSlug, onSaved, onCancel }) {
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');

  const save = async () => {
    const fd = new FormData();
    fd.append('image', file);
    fd.append('caption', caption);
    if (stageSlug) fd.append('stageSlug', stageSlug);
    await api.post(url, fd);
  };

  return (
    <AdminForm
      title="Subir una foto"
      onSave={save}
      onSaved={() => onSaved('Foto subida. Ya se ve en el sitio.')}
      onCancel={onCancel}
      saveLabel="Subir foto"
      failText="No se pudo subir, pero la foto sigue elegida."
    >
      <AdminFileInput id="gallery-image" label="Foto" file={file} required onChange={setFile} />
      <div>
        <label className="panel-label" htmlFor="gallery-caption">Descripción (opcional)</label>
        <input
          id="gallery-caption"
          className="panel-field"
          maxLength={500}
          aria-describedby="gallery-caption-ayuda"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
        <p id="gallery-caption-ayuda" className="mt-1.5 text-sm text-slate-700">
          Por ejemplo, el lugar o la actividad.
        </p>
      </div>
    </AdminForm>
  );
}

/** Fotos generales y por etapa: misma pantalla, distinta ruta de la API. */
export default function GalleryManager({ url, params, stageSlug, title, description, children }) {
  const section = useAdminSection(url, params);
  const { items, notice, isNew, openNew, close, done } = section;
  const [toDelete, setToDelete] = useState(null);

  if (isNew) return <PhotoForm url={url} stageSlug={stageSlug} onSaved={done} onCancel={close} />;

  const newButton = (
    <button type="button" onClick={openNew} className="panel-nuevo">
      <Plus className="h-5 w-5" aria-hidden="true" />
      Subir foto
    </button>
  );

  return (
    <>
      <AdminPageHeader title={title} description={description} actions={items?.length > 0 && newButton} />
      {children}
      {notice && <Notice>{notice}</Notice>}
      <ListState
        {...section}
        emptyTitle="Todavía no hay fotos"
        emptyText="Las fotos que subas acá se ven en la galería del sitio."
        emptyAction={newButton}
      >
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {items?.map((img) => (
            <li key={img.id} className="public-card flex flex-col overflow-hidden rounded-md">
              <img src={asset(img.imageUrl)} alt={img.caption || ''} loading="lazy" className="aspect-square w-full object-cover" />
              <p className="line-clamp-2 flex-1 px-3 pt-2 text-sm text-slate-700">
                {img.caption || 'Sin descripción'}
              </p>
              <button
                type="button"
                onClick={() =>
                  setToDelete({ url: `${url}/${img.id}`, title: '¿Eliminar esta foto?', name: img.caption, image: img.imageUrl })
                }
                className="panel-accion panel-accion-borrar m-2"
                aria-label={`Eliminar foto${img.caption ? `: ${img.caption}` : ''}`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Eliminar
              </button>
            </li>
          ))}
        </ul>
      </ListState>
      <DeleteDialog target={toDelete} onClose={() => setToDelete(null)} onDeleted={() => done('Foto eliminada.')} />
    </>
  );
}
