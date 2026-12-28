const { z } = require('zod');

const TEXT_MAX = 1000;
const TEXT_ERROR = `Escribí hasta ${TEXT_MAX} letras, sin símbolos raros.`;

// Texto plano con renglones. Las etiquetas HTML se guardan tal cual: el sitio las muestra como texto.
const uniformSettingsSchema = z
  .object({
    enabled: z.boolean('Elegí si está habilitada o deshabilitada.'),
    text: z.string(TEXT_ERROR).trim().max(TEXT_MAX, TEXT_ERROR).regex(/^[\P{Cc}\n\r\t]*$/u, TEXT_ERROR),
  })
  .refine(({ enabled, text }) => !enabled || text, {
    error: 'Para habilitarla, primero escribí el texto.',
    path: ['text'],
  });

module.exports = { TEXT_MAX, uniformSettingsSchema };
