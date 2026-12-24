const { z } = require('zod');

const memberSearchSchema = z.object({
  q: z
    .string('La búsqueda no es válida.')
    .trim()
    .max(100, 'La búsqueda admite hasta 100 caracteres.')
    .regex(/^\P{Cc}*$/u, 'La búsqueda no es válida.')
    .default(''),
  page: z
    .int('La página no es válida.')
    .min(1, 'La página no es válida.')
    .max(100_000, 'La página no es válida.')
    .default(1),
});

module.exports = { memberSearchSchema };
