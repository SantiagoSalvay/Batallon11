import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api, asset } from '../../services/api.js';
import AdminFileInput from './AdminFileInput.jsx';
import AdminPageHeader from './AdminPageHeader.jsx';
import { AdminForm, DeleteDialog, ItemRow, ListState, Notice, StatusPill } from './AdminUi.jsx';
import { useAdminSection } from './useAdminSection.js';

const formatDate = (d) => new Date(d).toLocaleDateString('es-AR', { dateStyle: 'long' });

function PostForm({ post, url, stageSlug, onSaved, onCancel }) {
  const [title, setTitle] = useState(post?.title ?? '');
  const [content, setContent] = useState(post?.content ?? '');
  const [published, setPublished] = useState(post?.published ?? true);
  const [images, setImages] = useState([]);
  const current = post?.images ?? [];

  const save = async () => {
    const fd = new FormData();
    fd.append('title', title);
    fd.append('content', content);
    if (stageSlug) fd.append('stageSlug', stageSlug);
    fd.append('published', String(published));
    images.forEach((item) => fd.append('image', item));
    if (post) await api.put(`${url}/${post.id}`, fd);
    else await api.post(url, fd);
  };

  return (
    <AdminForm
      title={post ? 'Editar publicación' : 'Nueva publicación'}
      onSave={save}
      onSaved={() => onSaved(published ? 'Listo, ya se ve en el sitio.' : 'Borrador guardado. Todavía no se ve en el sitio.')}
      onCancel={onCancel}
      saveLabel={published ? (post ? 'Guardar cambios' : 'Publicar') : 'Guardar borrador'}
      failText="No se pudo guardar, pero lo que escribiste sigue acá."
    >
      <div>
        <label className="panel-label" htmlFor="post-title">Título</label>
        <input id="post-title" className="panel-field" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label className="panel-label" htmlFor="post-content">Texto</label>
        <textarea id="post-content" rows={8} className="panel-field" required maxLength={50000} value={content} onChange={(e) => setContent(e.target.value)} />
      </div>
      <div>
        <AdminFileInput id="post-image" label="Fotos (opcional)" files={images} currentImageUrl={post?.imageUrl} multiple maxFiles={6} onChange={setImages} />
        {current.length > 0 && (
          <div className="mt-3">
            <p className="text-sm text-slate-700">
              {images.length > 0
                ? 'Al guardar, las fotos nuevas reemplazan a estas, también en la galería:'
                : 'Fotos actuales. Si agregás nuevas, las reemplazan:'}
            </p>
            <div className={`mt-2 flex flex-wrap gap-2 ${images.length > 0 ? 'opacity-50' : ''}`}>
              {current.map((img) => (
                <img key={img.id} src={asset(img.imageUrl)} alt="" className="h-20 w-24 rounded object-cover" />
              ))}
            </div>
          </div>
        )}
      </div>
      <fieldset>
        <legend className="panel-label">¿Quién la puede ver?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            [true, 'Todos', 'Se publica en el sitio.'],
            [false, 'Nadie todavía', 'Se guarda como borrador, sin mostrarse en el sitio.'],
          ].map(([value, label, help]) => (
            <label key={label} className="panel-opcion">
              <input type="radio" name="published" checked={published === value} onChange={() => setPublished(value)} />
              <span>
                <span className="block font-bold text-petrol-900">{label}</span>
                <span className="text-sm text-slate-700">{help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </AdminForm>
  );
}

/** Publicaciones generales y por etapa: misma pantalla, distinta ruta de la API. */
export default function PostsManager({ url, params, stageSlug, title, description, children }) {
  const section = useAdminSection(url, params);
  const { items, notice, isNew, editing, openNew, openEdit, close, done } = section;
  const [toDelete, setToDelete] = useState(null);

  if (isNew || editing) {
    return (
      <PostForm key={editing?.id ?? 'nueva'} post={editing} url={url} stageSlug={stageSlug} onSaved={done} onCancel={close} />
    );
  }

  const newButton = (
    <button type="button" onClick={openNew} className="panel-nuevo">
      <Plus className="h-5 w-5" aria-hidden="true" />
      Nueva publicación
    </button>
  );

  return (
    <>
      <AdminPageHeader title={title} description={description} actions={items?.length > 0 && newButton} />
      {children}
      {notice && <Notice>{notice}</Notice>}
      <ListState
        {...section}
        emptyTitle="Todavía no hay publicaciones"
        emptyText="Contá una actividad, un campamento o un aviso. Podés guardarla como borrador antes de mostrarla."
        emptyAction={newButton}
      >
        <ul className="space-y-3">
          {items?.map((p) => (
            <ItemRow
              key={p.id}
              image={p.imageUrl}
              title={p.title}
              pill={<StatusPill published={p.published} />}
              detail={formatDate(p.createdAt)}
              onEdit={() => openEdit(p)}
              onDelete={() => setToDelete({ url: `${url}/${p.id}`, title: '¿Eliminar esta publicación?', name: p.title, note: p.imageUrl && 'Sus fotos también se borran de la galería.' })}
            />
          ))}
        </ul>
      </ListState>
      <DeleteDialog target={toDelete} onClose={() => setToDelete(null)} onDeleted={() => done('Publicación eliminada.')} />
    </>
  );
}
