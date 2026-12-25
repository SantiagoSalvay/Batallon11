const { z } = require('zod');

const version = z.number('Falta la versión.').int().min(0);

const approveSchema = z.object({ version });
const inPersonSchema = z.object({
  version,
  confirmed: z.literal(true, 'Confirmá que viste el DNI.'),
});
const retrySchema = z.object({
  version,
  reason: z.enum(['BORROSA', 'CORTADA', 'REFLEJOS', 'LADO', 'DATOS', 'OTRO'], 'Elegí un motivo.'),
});

/** Llega como texto porque el formulario lleva un archivo. */
const photoConsentSchema = z.object({
  consent: z.literal('true', 'Para subir la foto hace falta que aceptes para qué se usa.'),
});

module.exports = { approveSchema, inPersonSchema, retrySchema, photoConsentSchema };
