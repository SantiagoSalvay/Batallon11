const { z } = require('zod');
const { isValidStageSlug } = require('../lib/stages');
const { isPublicId } = require('../utils/publicId');
const { memberSearchSchema } = require('./memberSchemas');

const STAGE_ERROR = 'La etapa no es válida.';
const stageSlug = z.string(STAGE_ERROR).refine(isValidStageSlug, STAGE_ERROR);

const printSchema = z.object({ stageSlug: z.literal('none').or(stageSlug).optional() });

const childSearchSchema = printSchema.extend({
  q: memberSearchSchema.shape.q,
  status: z.enum(['active', 'inactive'], 'El estado no es válido.').default('active'),
});

const IDS_ERROR = 'Elegí entre 1 y 200 personas.';
const stageChangeSchema = z.object({
  ids: z
    .array(z.custom(isPublicId, IDS_ERROR), IDS_ERROR)
    .min(1, IDS_ERROR)
    .max(200, IDS_ERROR)
    .transform((ids) => [...new Set(ids)]),
  stageSlug: stageSlug.nullable(),
});

module.exports = { printSchema, childSearchSchema, stageChangeSchema };
