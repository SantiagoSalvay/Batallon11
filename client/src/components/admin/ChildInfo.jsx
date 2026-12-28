import { Phone as PhoneIcon } from 'lucide-react';
import { localStageBySlug } from '../../lib/stages.js';

const RELATIONSHIPS = { MADRE: 'madre', PADRE: 'padre', TUTOR: 'tutor/a', OTRO: 'otro vínculo' };

export const stageName = (slug) => localStageBySlug(slug)?.name ?? 'Sin etapa';
export const fullName = (p) => `${p.firstName} ${p.lastName}`;

/** Quién responde por la persona; el titular que se anotó a sí mismo responde por él. */
export const responsibleText = ({ isSelf, responsible }) =>
  isSelf ? 'Se anotó por su cuenta' : `${fullName(responsible)} (${RELATIONSHIPS[responsible.relationship] ?? 'vínculo sin indicar'})`;

export function Phone({ number, of }) {
  return (
    <a
      href={`tel:${number.replace(/[^\d+]/g, '')}`}
      aria-label={`Llamar al ${number}, de ${of}`}
      className="relative z-10 inline-flex min-h-12 items-center gap-2 font-bold text-petrol-600 underline underline-offset-4"
    >
      <PhoneIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
      Llamar al {number}
    </a>
  );
}

const FLAGS = [
  ['allergies', 'Alergias', 'bg-red-100 text-red-900'],
  ['medication', 'Medicación', 'bg-amber-100 text-amber-900'],
  ['talk', 'Hablar con la familia', 'bg-sky-100 text-sky-900'],
  ['noHealth', 'Sin ficha de salud', 'panel-estado-no'],
];

/** Marcas de salud y, para el ADMIN, las que piden una decisión. */
export function ChildPills({ child }) {
  const pills = [
    ...FLAGS.filter(([key]) => child.flags[key]).map(([, label, style]) => [label, style]),
    ...(child.approved === false ? [['Sin verificar', 'bg-amber-100 text-amber-900']] : []),
    ...(child.stageSlug ? [] : [['Sin etapa', 'bg-sol !text-petrol-950']]),
    ...(child.suggestedStageSlug && !child.deactivatedAt ? [['Le corresponde otra etapa por edad', 'bg-amber-100 text-amber-900']] : []),
    ...(child.possibleDuplicate ? [['Posible repetido', 'bg-red-100 text-red-900']] : []),
    ...(child.deactivatedAt ? [['De baja', 'panel-estado-no']] : []),
  ];
  if (!pills.length) return null;
  return (
    <ul aria-label="Marcas" className="flex flex-wrap gap-1.5">
      {pills.map(([label, style]) => <li key={label} className={`panel-estado ${style}`}>{label}</li>)}
    </ul>
  );
}
