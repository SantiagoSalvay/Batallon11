import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { LOCAL_STAGES, localStageBySlug } from '../../lib/stages.js';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import AttendanceHistory from '../../components/admin/AttendanceHistory.jsx';
import PeopleTabs from '../../components/admin/PeopleTabs.jsx';
import TakeAttendance from '../../components/admin/TakeAttendance.jsx';
import { DeleteDialog } from '../../components/admin/AdminUi.jsx';
import { NoStage } from '../../components/admin/StageScope.jsx';
import { useUnsavedGuard } from '../../components/admin/useUnsavedGuard.js';

const VIEWS = [
  ['lista', 'Tomar lista'],
  ['historial', 'Historial'],
];

export default function AttendanceAdmin() {
  const { user } = useAuth();
  const isAdmin = user.role === 'ADMIN';
  const [slug, setSlug] = useState(isAdmin ? LOCAL_STAGES[0].slug : user.stageSlug);
  const [view, setView] = useState('lista');
  const [dirty, setDirty] = useState(false);
  const { guard, target, stay } = useUnsavedGuard(
    dirty,
    'Hay marcas de asistencia sin guardar. Si salís ahora, se pierden.'
  );
  const stage = localStageBySlug(slug);

  if (!stage) return <NoStage />;

  return (
    <>
      <PeopleTabs />
      <AdminPageHeader title="Asistencia" description={isAdmin ? 'Elegí la etapa y tocá a los que vinieron.' : stage.name} />
      {isAdmin && (
        <div className="mb-4 sm:max-w-sm">
          <label className="panel-label" htmlFor="asistencia-etapa">Etapa</label>
          <select
            id="asistencia-etapa"
            className="panel-field"
            value={slug}
            onChange={(e) => {
              const { value } = e.target;
              guard(() => setSlug(value));
            }}
          >
            {LOCAL_STAGES.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
          </select>
        </div>
      )}
      <div role="group" aria-label="Qué ver" className="mb-6 flex flex-wrap gap-2">
        {VIEWS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => id !== view && guard(() => setView(id))}
            className="panel-accion !min-h-12"
          >
            {label}
          </button>
        ))}
      </div>
      {view === 'lista' ? (
        <TakeAttendance key={slug} stageSlug={slug} guard={guard} onDirty={setDirty} />
      ) : (
        <AttendanceHistory key={slug} stageSlug={slug} />
      )}
      <DeleteDialog target={target} onClose={stay} />
    </>
  );
}
