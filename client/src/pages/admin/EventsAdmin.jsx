import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api, asset } from '../../services/api.js';
import AdminFileInput from '../../components/admin/AdminFileInput.jsx';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import { AdminForm, DeleteDialog, ItemRow, ListState, Notice } from '../../components/admin/AdminUi.jsx';
import { useAdminSection } from '../../components/admin/useAdminSection.js';

const formatDate = (d) =>
  new Date(d).toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short' });

function toDatetimeLocal(d) {
  const date = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function EventForm({ event, onSaved, onCancel }) {
  const [title, setTitle] = useState(event?.title ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  const [date, setDate] = useState(event ? toDatetimeLocal(event.date) : '');
  const [location, setLocation] = useState(event?.location ?? '');
  const [image, setImage] = useState(null);

  const save = async () => {
    const fd = new FormData();
    fd.append('title', title);
    fd.append('description', description);
    fd.append('date', new Date(date).toISOString());
    fd.append('location', location);
    if (image) fd.append('image', image);
    if (event) await api.put(`/events/${event.id}`, fd);
    else await api.post('/events', fd);
  };

  return (
    <AdminForm
      title={event ? 'Editar evento' : 'Nuevo evento'}
      onSave={save}
      onSaved={() => onSaved('Listo, el evento ya está en la agenda del sitio.')}
      onCancel={onCancel}
      saveLabel={event ? 'Guardar cambios' : 'Publicar evento'}
      failText="No se pudo guardar, pero lo que escribiste sigue acá."
    >
      <div>
        <label className="panel-label" htmlFor="event-title">Nombre del evento</label>
        <input id="event-title" className="panel-field" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label className="panel-label" htmlFor="event-date">Fecha y hora</label>
          <input id="event-date" type="datetime-local" className="panel-field" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="panel-label" htmlFor="event-location">Lugar (opcional)</label>
          <input id="event-location" className="panel-field" maxLength={300} value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="panel-label" htmlFor="event-description">Descripción</label>
        <textarea id="event-description" rows={5} className="panel-field" required maxLength={10000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div>
        <AdminFileInput id="event-image" label="Foto (opcional)" file={image} currentImageUrl={event?.imageUrl} onChange={setImage} />
        {event?.imageUrl && (
          <>
            <p className="mt-3 text-sm text-slate-700">
              {image ? 'Al guardar, la foto nueva reemplaza a esta:' : 'Foto actual:'}
            </p>
            <img src={asset(event.imageUrl)} alt="" className={`mt-2 h-28 rounded object-cover ${image ? 'opacity-50' : ''}`} />
          </>
        )}
      </div>
    </AdminForm>
  );
}

export default function EventsAdmin() {
  const section = useAdminSection('/events');
  const { items, notice, isNew, editing, openNew, openEdit, close, done } = section;
  const [toDelete, setToDelete] = useState(null);

  if (isNew || editing) {
    return <EventForm key={editing?.id ?? 'nuevo'} event={editing} onSaved={done} onCancel={close} />;
  }

  const newButton = (
    <button type="button" onClick={openNew} className="panel-nuevo">
      <Plus className="h-5 w-5" aria-hidden="true" />
      Nuevo evento
    </button>
  );

  return (
    <>
      <AdminPageHeader
        title="Eventos"
        description="La agenda que aparece en la portada del sitio."
        actions={items?.length > 0 && newButton}
      />
      {notice && <Notice>{notice}</Notice>}
      <ListState
        {...section}
        emptyTitle="La agenda está vacía"
        emptyText="Sumá el próximo campamento, encuentro o salida con su día y lugar."
        emptyAction={newButton}
      >
        <ul className="space-y-3">
          {items?.map((ev) => (
            <ItemRow
              key={ev.id}
              image={ev.imageUrl}
              title={ev.title}
              pill={new Date(ev.date) < new Date() && <span className="panel-estado panel-estado-no">Ya pasó</span>}
              detail={`${formatDate(ev.date)}${ev.location ? `, ${ev.location}` : ''}`}
              onEdit={() => openEdit(ev)}
              onDelete={() => setToDelete({ url: `/events/${ev.id}`, title: '¿Eliminar este evento?', name: ev.title })}
            />
          ))}
        </ul>
      </ListState>
      <DeleteDialog target={toDelete} onClose={() => setToDelete(null)} onDeleted={() => done('Evento eliminado.')} />
    </>
  );
}
