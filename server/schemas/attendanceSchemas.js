const { z } = require('zod');
const { isValidStageSlug } = require('../lib/stages');
const { today } = require('../utils/age');
const { isPublicId } = require('../utils/publicId');

const DATE_ERROR = 'La fecha no es válida.';
const MONTH_ERROR = 'El mes no es válido.';
const LIST_ERROR = 'La lista no es válida. Actualizá la página y probá de nuevo.';
const MARK_ERROR = 'Marcá si está presente o ausente.';
const MAX_INT = 2_147_483_647;

const stageSlug = z.string('Elegí una etapa.').refine(isValidStageSlug, 'Elegí una etapa.');

/** Un sábado que ya llegó, en hora de Córdoba. */
const saturday = z.iso
  .date({ error: DATE_ERROR, abort: true })
  .refine((date) => date >= '2000-01-01', { error: DATE_ERROR, abort: true })
  .refine((date) => new Date(date).getUTCDay() === 6, {
    error: 'La asistencia se toma solo los sábados.',
    abort: true,
  })
  .refine((date) => date <= today(), 'Ese sábado todavía no llegó.');

const attendanceQuerySchema = z.object({ stageSlug, date: saturday.optional() });

const attendanceHistorySchema = z.object({
  stageSlug,
  month: z.string(MONTH_ERROR).regex(/^2\d{3}-(0[1-9]|1[0-2])$/, MONTH_ERROR),
});

const attendanceSaveSchema = z.object({
  stageSlug,
  date: saturday,
  version: z.int(LIST_ERROR).min(0, LIST_ERROR).max(MAX_INT, LIST_ERROR),
  entries: z
    .array(
      z.object({
        id: z.custom(isPublicId, LIST_ERROR),
        // null = sin registro ese día; solo al corregir una lista ya tomada.
        present: z.boolean(MARK_ERROR).nullable(),
      }),
      LIST_ERROR
    )
    .min(1, 'No hay nadie para tomar lista.')
    .max(2000, LIST_ERROR)
    .refine(
      (entries) => new Set(entries.map((e) => e.id)).size === entries.length,
      'Hay una persona repetida en la lista.'
    ),
}).refine(({ version, entries }) => version > 0 || entries.every((e) => e.present !== null), {
  error: MARK_ERROR,
  path: ['entries'],
});

module.exports = {
  MARK_ERROR,
  attendanceQuerySchema,
  attendanceHistorySchema,
  attendanceSaveSchema,
};
