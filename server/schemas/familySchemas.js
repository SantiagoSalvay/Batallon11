const { z } = require('zod');
const { ageOf } = require('../utils/age');
const { text, personName, phone, dni, birthDate } = require('./fields');

const accountSchema = z.object({
  firstName: personName('Ingresá tu nombre (hasta 80 caracteres).'),
  lastName: personName('Ingresá tu apellido (hasta 80 caracteres).'),
  dni,
  birthDate: birthDate.refine(
    (date) => ageOf(date) >= 18,
    'La cuenta tiene que ser de una persona de 18 años o más.'
  ),
  address: text(5, 200, 'Ingresá tu dirección (entre 5 y 200 caracteres).'),
  phone: phone('Ingresá tu celular con código de área (10 a 15 números).'),
});

const emergency = z
  .object(
    {
      name: personName('Ingresá el nombre del contacto de emergencia (hasta 80 caracteres).'),
      relationship: text(1, 40, 'Ingresá el vínculo del contacto de emergencia (hasta 40 caracteres).'),
      phone: phone('Ingresá el celular del contacto con código de área (10 a 15 números).'),
    },
    'El contacto de emergencia no es válido.'
  )
  .nullable();

const photoConsent = z.boolean('La autorización de fotos no es válida.');

const childFields = z.object({
  firstName: personName('Ingresá el nombre (hasta 80 caracteres).'),
  lastName: personName('Ingresá el apellido (hasta 80 caracteres).'),
  dni,
  birthDate,
  relationship: z.enum(['MADRE', 'PADRE', 'TUTOR', 'OTRO'], 'Elegí tu vínculo.'),
  emergency,
});
// El titular usa los datos de la cuenta: lo demás que mande se descarta.
const selfFields = z.object({ emergency });

const addChildSchema = childFields.extend({ photoConsent });
const addSelfSchema = selfFields.extend({ isSelf: z.literal(true), photoConsent });

const addMemberSchema = {
  safeParse: (body) => (body?.isSelf === true ? addSelfSchema : addChildSchema).safeParse(body),
};

const photoConsentSchema = z.object({ granted: photoConsent });

// A diferencia de `text`, admite saltos de línea: son cuadros de texto largos.
const longText = (max) => {
  const error = `Usá hasta ${max} caracteres.`;
  return z.string(error).trim().max(max, error).regex(/^[\P{Cc}\n\r\t]*$/u, error);
};

const answer = (detailError) =>
  z
    .object(
      {
        answer: z.enum(['NO', 'YES', 'TALK'], 'Elegí una de las tres opciones.'),
        detail: longText(1000).default(''),
      },
      'Elegí una de las tres opciones.'
    )
    .refine((v) => v.answer !== 'YES' || v.detail, { path: ['detail'], message: detailError })
    .transform((v) => (v.answer === 'YES' ? v : { answer: v.answer, detail: '' }));

const healthSchema = z.object({
  health: z.object(
    {
      allergies: answer('Contanos qué alergias tiene.'),
      conditions: answer('Contanos qué enfermedades o condiciones tiene.'),
      medication: answer('Contanos qué medicación toma, con dosis y horario.'),
      diet: answer('Contanos qué restricciones alimentarias tiene.'),
      insurance: longText(100).default(''),
      insuranceNumber: longText(100).default(''),
      emergencyInstructions: longText(1000).default(''),
      notes: longText(1000).default(''),
    },
    'Completá la ficha de salud.'
  ),
  consent: z.literal(true, 'Para guardar la ficha hace falta aceptar el uso de los datos de salud.'),
});

module.exports = {
  accountSchema,
  addMemberSchema,
  updateChildSchema: childFields,
  updateSelfSchema: selfFields,
  photoConsentSchema,
  healthSchema,
};
